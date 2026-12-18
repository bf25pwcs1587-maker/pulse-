import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import {
  CLINIC_RULES,
  checkPrescriptionAllergy,
  scoreTriageVitals,
  validateSlotBookingInput,
} from './clinicRules.ts';
import type { AppointmentStatus, UserRole } from './clinicRules.ts';
import {
  AppointmentContext,
  BillingContext,
  InvalidTransitionError,
  NotificationDispatcherFactory,
  resolvePaymentAdapter,
} from './patterns.ts';
import type { NotificationChannel, PaymentMethod } from './patterns.ts';
import {
  hashPassword,
  sanitizeCsvCell,
  signSessionToken,
  verifyPassword,
} from './security.ts';
import { createInitialSeedState } from './seedData.ts';
import type {
  AppointmentRecord,
  ClinicStoreState,
  PrescriptionRecord,
} from './seedData.ts';

export interface RepositoryOptions {
  persistPath?: string | null;
}

export interface AuthViewer {
  email: string;
  name: string;
  role: UserRole;
  patientId?: string;
}

export class ClinicRepository {
  private state: ClinicStoreState;
  private readonly persistPath: string | null;

  constructor(options: RepositoryOptions = {}) {
    if (options.persistPath === null) {
      this.persistPath = null;
    } else {
      const isServerless = Boolean(
        process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NOW_REGION
      );
      const baseDir = isServerless
        ? path.join(os.tmpdir(), 'pulsecare-opd-data')
        : path.resolve(process.cwd(), '.data');
      const target = options.persistPath
        ? path.resolve(baseDir, options.persistPath)
        : path.resolve(baseDir, 'clinicsync-store.json');
      if (!target.startsWith(baseDir + path.sep)) {
        throw new Error('Invalid persistence path outside .data directory.');
      }
      this.persistPath = target;
    }

    this.state = this.loadOrSeed();
  }

  private loadOrSeed(): ClinicStoreState {
    if (this.persistPath && fs.existsSync(this.persistPath)) {
      try {
        const raw = fs.readFileSync(this.persistPath, 'utf8');
        const parsed = JSON.parse(raw) as ClinicStoreState;
        if (Array.isArray(parsed.doctors) && Array.isArray(parsed.accounts)) {
          return parsed;
        }
      } catch {
        // Fall through to clean seed if store file is malformed
      }
    }
    const seeded = createInitialSeedState();
    this.saveToDisk(seeded);
    return seeded;
  }

  private saveToDisk(stateToSave: ClinicStoreState = this.state) {
    if (!this.persistPath) return;
    try {
      const dir = path.dirname(this.persistPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      }
      const tmpPath = `${this.persistPath}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(stateToSave, null, 2), {
        encoding: 'utf8',
        mode: 0o600,
      });
      fs.renameSync(tmpPath, this.persistPath);
    } catch {
      // Keep running in-memory if filesystem is read-only (e.g., restricted serverless sandbox)
    }
  }

  reset(actor = 'Admin') {
    const existingAdminHash = this.state.adminPasscodeHash;
    this.state = createInitialSeedState();
    this.state.adminPasscodeHash = existingAdminHash;
    this.addAudit('DEMO_RESET', actor, 'PulseCare OPD schedule restored to clean initial seed.');
    this.saveToDisk();
    return this.getSnapshot({ email: 'admin@clinicsync.pk', name: actor, role: 'ADMIN' });
  }

  getSnapshot(viewer?: AuthViewer | null) {
    const isStaff =
      viewer?.role === 'ADMIN' || viewer?.role === 'DOCTOR' || viewer?.role === 'NURSE';

    const ownAppointmentIds = new Set(
      viewer?.role === 'PATIENT' && viewer.patientId
        ? this.state.appointments
            .filter((a) => a.patientId === viewer.patientId)
            .map((a) => a.id)
        : []
    );

    const sortedAppointments = [...this.state.appointments]
      .sort((a, b) => {
        const activeRank = (s: AppointmentStatus) =>
          s === 'CHECKED_IN' || s === 'IN_CONSULTATION'
            ? 0
            : s === 'CONFIRMED' || s === 'REQUESTED'
            ? 1
            : 2;
        const rankDiff = activeRank(a.status) - activeRank(b.status);
        if (rankDiff !== 0) return rankDiff;
        if (b.urgencyLevel !== a.urgencyLevel) return b.urgencyLevel - a.urgencyLevel;
        return a.createdAt.localeCompare(b.createdAt);
      })
      .map((appt) => {
        if (isStaff || (viewer?.role === 'PATIENT' && appt.patientId === viewer.patientId)) {
          return appt;
        }
        return {
          ...appt,
          patientId: 'Protected',
          patientName: 'Reserved Slot',
          notes: 'Confidential clinical visit',
        };
      });

    // Enforce privacy boundary: patients only see full Rx details for their own patientId
    const visiblePrescriptions = [...this.state.prescriptions]
      .reverse()
      .map((rx) => {
        if (!viewer) {
          return {
            id: rx.id,
            appointmentId: rx.appointmentId,
            patientId: 'Protected',
            patientName: 'Protected Patient',
            doctorName: rx.doctorName,
            medicationName: 'Protected Clinical Record (Sign in to inspect)',
            dosage: 'Protected',
            instructions: 'Protected by patient privacy RBAC.',
            issuedAt: rx.issuedAt,
          };
        }
        if (viewer.role === 'PATIENT' && rx.patientId !== viewer.patientId) {
          return {
            id: rx.id,
            appointmentId: rx.appointmentId,
            patientId: 'Protected',
            patientName: 'Another Patient',
            doctorName: rx.doctorName,
            medicationName: 'Restricted (Belongs to another patient)',
            dosage: 'Restricted',
            instructions: 'IDOR protection active: you may only inspect your own prescriptions.',
            issuedAt: rx.issuedAt,
          };
        }
        return rx;
      });

    const visiblePatients = this.state.patients.map((p) => {
      if (isStaff || (viewer?.role === 'PATIENT' && p.id === viewer.patientId)) {
        return p;
      }
      return {
        ...p,
        name: 'Protected Patient',
        phone: `${p.phone.slice(0, 4)}•••••••`,
        allergies: [],
        insurancePlan: p.hasValidInsurance ? 'Verified Insurance Plan' : undefined,
      };
    });

    const visibleReceipts = isStaff
      ? [...this.state.receipts].reverse()
      : viewer?.role === 'PATIENT'
      ? [...this.state.receipts]
          .filter((r) => ownAppointmentIds.has(r.appointmentId))
          .reverse()
      : [];

    const visibleNotifications = isStaff
      ? [...this.state.notifications].reverse()
      : viewer?.role === 'PATIENT'
      ? [...this.state.notifications]
          .filter((n) =>
            n.appointmentId
              ? ownAppointmentIds.has(n.appointmentId)
              : [...ownAppointmentIds].some((id) => n.message.includes(id))
          )
          .reverse()
      : [];

    const visibleAuditLogs = isStaff
      ? [...this.state.auditLogs].reverse().slice(0, 25)
      : [...this.state.auditLogs]
          .filter((log) => {
            if (viewer?.role === 'PATIENT' && log.actor === viewer.email) {
              return true;
            }
            return (
              log.event !== 'LOGIN_FAILED' &&
              log.event !== 'ACCOUNT_LOCKED' &&
              log.event !== 'ADMIN_LOGIN_FAILED' &&
              log.event !== 'IDOR_BLOCKED'
            );
          })
          .reverse()
          .slice(0, 25)
          .map((log) => ({
            ...log,
            actor:
              viewer?.role === 'PATIENT' && log.actor === viewer.email
                ? log.actor
                : 'System Security Guard',
          }));

    const settledRevenuePkr = this.state.receipts.reduce((sum, r) => sum + r.amountPkr, 0);

    return {
      doctors: this.state.doctors,
      patients: visiblePatients,
      appointments: sortedAppointments,
      receipts: visibleReceipts,
      notifications: visibleNotifications,
      prescriptions: visiblePrescriptions,
      auditLogs: visibleAuditLogs,
      settledRevenuePkr,
      adminConfigured: Boolean(process.env.ADMIN_PASSCODE || this.state.adminPasscodeHash),
    };
  }

  private addAudit(event: string, actor: string, detail: string) {
    this.state.auditLogs.push({
      id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      event,
      actor,
      detail,
      timestamp: new Date().toISOString(),
    });
    if (this.state.auditLogs.length > 250) {
      this.state.auditLogs.splice(0, this.state.auditLogs.length - 250);
    }
  }

  authenticate(email: string, password: string) {
    const account = this.state.accounts.find(
      (a) => a.email.toLowerCase() === email.trim().toLowerCase()
    );
    if (!account) {
      return { statusCode: 401, ok: false, error: 'Invalid email or password.' };
    }

    const now = Date.now();
    if (account.lockedUntilMs && account.lockedUntilMs > now) {
      const minsLeft = Math.ceil((account.lockedUntilMs - now) / 60000);
      return {
        statusCode: 423,
        ok: false,
        lockedUntilMs: account.lockedUntilMs,
        error: `Account locked after ${CLINIC_RULES.MAX_LOGIN_ATTEMPTS} consecutive failed attempts. Try again in ${minsLeft} minute(s).`,
      };
    }

    if (account.lockedUntilMs && account.lockedUntilMs <= now) {
      account.lockedUntilMs = null;
      account.failedAttempts = 0;
    }

    if (!verifyPassword(password, account.passwordHash)) {
      account.failedAttempts += 1;
      if (account.failedAttempts >= CLINIC_RULES.MAX_LOGIN_ATTEMPTS) {
        account.lockedUntilMs = now + CLINIC_RULES.LOCKOUT_MINUTES * 60 * 1000;
        this.addAudit(
          'ACCOUNT_LOCKED',
          account.email,
          `Account locked for ${CLINIC_RULES.LOCKOUT_MINUTES} minutes after ${account.failedAttempts} consecutive wrong passwords (AC-01 / TC-12).`
        );
        this.saveToDisk();
        return {
          statusCode: 423,
          ok: false,
          failedAttempts: account.failedAttempts,
          lockedUntilMs: account.lockedUntilMs,
          error: `Account locked for ${CLINIC_RULES.LOCKOUT_MINUTES} minutes due to ${CLINIC_RULES.MAX_LOGIN_ATTEMPTS} failed login attempts.`,
        };
      }
      this.addAudit(
        'LOGIN_FAILED',
        account.email,
        `Invalid password attempt ${account.failedAttempts}/${CLINIC_RULES.MAX_LOGIN_ATTEMPTS}.`
      );
      this.saveToDisk();
      return {
        statusCode: 401,
        ok: false,
        failedAttempts: account.failedAttempts,
        error: `Invalid password (${account.failedAttempts}/${CLINIC_RULES.MAX_LOGIN_ATTEMPTS} attempts before 15-min lockout).`,
      };
    }

    account.failedAttempts = 0;
    account.lockedUntilMs = null;
    const token = signSessionToken({
      email: account.email,
      name: account.name,
      role: account.role,
      patientId: account.patientId,
    });
    this.addAudit('LOGIN_SUCCESS', account.email, `Signed session issued for ${account.role}.`);
    this.saveToDisk();

    return {
      statusCode: 200,
      ok: true,
      token,
      user: {
        email: account.email,
        name: account.name,
        role: account.role,
        patientId: account.patientId,
      },
    };
  }

  registerPatient(input: {
    name: string;
    email: string;
    password: string;
    phone: string;
    age: number;
    hasValidInsurance: boolean;
    allergies: string[];
  }) {
    const cleanName = input.name.trim();
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanPhone = input.phone.replace(/\D/g, '');

    if (cleanName.length < 2 || cleanName.length > 80) {
      return { statusCode: 400, ok: false, error: 'Patient full name must be 2–80 characters.' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { statusCode: 400, ok: false, error: 'Enter a valid email address.' };
    }
    if (input.password.length < 8) {
      return { statusCode: 400, ok: false, error: 'Password must be at least 8 characters long.' };
    }
    if (cleanPhone.length !== 11 || !cleanPhone.startsWith('03')) {
      return {
        statusCode: 400,
        ok: false,
        error: 'Phone must be a valid 11-digit Pakistani mobile number (03XXXXXXXXX).',
      };
    }
    if (!Number.isFinite(input.age) || input.age < 1 || input.age > 120) {
      return { statusCode: 400, ok: false, error: 'Age must be between 1 and 120 years.' };
    }
    if (this.state.accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
      return { statusCode: 409, ok: false, error: 'An account with this email already exists.' };
    }

    const patientId = `P-${104 + this.state.patients.length}`;
    this.state.patients.push({
      id: patientId,
      name: cleanName,
      phone: cleanPhone,
      age: Math.round(input.age),
      hasValidInsurance: Boolean(input.hasValidInsurance),
      insurancePlan: input.hasValidInsurance ? 'Verified Campus Health Plan (70%)' : undefined,
      allergies: input.allergies.map((a) => a.trim()).filter(Boolean),
    });

    this.state.accounts.push({
      email: cleanEmail,
      passwordHash: hashPassword(input.password),
      name: cleanName,
      role: 'PATIENT',
      patientId,
      failedAttempts: 0,
      lockedUntilMs: null,
    });

    const token = signSessionToken({
      email: cleanEmail,
      name: cleanName,
      role: 'PATIENT',
      patientId,
    });

    this.addAudit('PATIENT_REGISTERED', cleanEmail, `Registered patient ${patientId} (${cleanName}).`);
    this.saveToDisk();

    return {
      statusCode: 201,
      ok: true,
      token,
      user: {
        email: cleanEmail,
        name: cleanName,
        role: 'PATIENT' as UserRole,
        patientId,
      },
    };
  }

  authenticateOrClaimAdmin(passcode: string) {
    const trimmed = passcode.trim();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const now = Date.now();

    if (this.state.adminLockedUntilMs && this.state.adminLockedUntilMs > now) {
      const minsLeft = Math.ceil((this.state.adminLockedUntilMs - now) / 60000);
      return {
        statusCode: 423,
        ok: false,
        error: `Admin portal locked after repeated invalid passcodes. Try again in ${minsLeft} minute(s).`,
      };
    }

    if (envPasscode) {
      const providedBuf = Buffer.from(trimmed, 'utf8');
      const expectedBuf = Buffer.from(envPasscode, 'utf8');
      const matches =
        providedBuf.length === expectedBuf.length &&
        crypto.timingSafeEqual(providedBuf, expectedBuf);
      if (!matches) {
        this.state.adminFailedAttempts += 1;
        if (this.state.adminFailedAttempts >= CLINIC_RULES.MAX_LOGIN_ATTEMPTS) {
          this.state.adminLockedUntilMs = now + CLINIC_RULES.LOCKOUT_MINUTES * 60 * 1000;
        }
        this.addAudit('ADMIN_LOGIN_FAILED', 'Admin', 'Invalid ADMIN_PASSCODE attempt.');
        this.saveToDisk();
        return {
          statusCode: this.state.adminLockedUntilMs ? 423 : 401,
          ok: false,
          error: this.state.adminLockedUntilMs
            ? 'Admin access locked for 15 minutes after 3 failed attempts.'
            : 'Invalid Admin passcode.',
        };
      }
      this.state.adminFailedAttempts = 0;
      this.state.adminLockedUntilMs = null;
    } else if (!this.state.adminPasscodeHash) {
      if (trimmed.length < 8) {
        return {
          statusCode: 400,
          ok: false,
          error: 'Initial Admin passcode must be at least 8 characters.',
        };
      }
      this.state.adminPasscodeHash = hashPassword(trimmed);
      this.state.adminFailedAttempts = 0;
      this.addAudit('ADMIN_CLAIMED', 'Admin', 'Initial Admin passcode claimed and scrypt-hashed.');
    } else {
      if (!verifyPassword(trimmed, this.state.adminPasscodeHash)) {
        this.state.adminFailedAttempts += 1;
        if (this.state.adminFailedAttempts >= CLINIC_RULES.MAX_LOGIN_ATTEMPTS) {
          this.state.adminLockedUntilMs = now + CLINIC_RULES.LOCKOUT_MINUTES * 60 * 1000;
        }
        this.addAudit('ADMIN_LOGIN_FAILED', 'Admin', 'Invalid claimed Admin passcode.');
        this.saveToDisk();
        return {
          statusCode: this.state.adminLockedUntilMs ? 423 : 401,
          ok: false,
          error: this.state.adminLockedUntilMs
            ? 'Admin access locked for 15 minutes after 3 failed attempts.'
            : 'Invalid Admin passcode.',
        };
      }
      this.state.adminFailedAttempts = 0;
      this.state.adminLockedUntilMs = null;
    }

    const token = signSessionToken({
      email: 'admin@clinicsync.pk',
      name: 'Talha Mahmood (Clinic Admin)',
      role: 'ADMIN',
    });
    this.addAudit('ADMIN_LOGIN_SUCCESS', 'Admin', 'Authenticated as Clinic Admin.');
    this.saveToDisk();

    return {
      statusCode: 200,
      ok: true,
      token,
      user: {
        email: 'admin@clinicsync.pk',
        name: 'Talha Mahmood (Clinic Admin)',
        role: 'ADMIN' as UserRole,
      },
    };
  }

  bookAppointment(
    input: {
      patientId: string;
      doctorId: string;
      slotTime: string;
      durationMinutes: number;
      phoneOverride?: string;
      paymentMethod: PaymentMethod;
      channel: NotificationChannel;
      notes?: string;
    },
    viewer: AuthViewer
  ) {
    const allowedMethods: PaymentMethod[] = ['JAZZCASH', 'STRIPE', 'CASH'];
    const allowedChannels: NotificationChannel[] = ['SMS', 'EMAIL', 'IN_APP'];
    if (!allowedMethods.includes(input.paymentMethod)) {
      return { statusCode: 400, ok: false, error: 'Unsupported payment method.' };
    }
    if (!allowedChannels.includes(input.channel)) {
      return { statusCode: 400, ok: false, error: 'Unsupported notification channel.' };
    }

    const resolvedPatientId =
      viewer.role === 'PATIENT' && viewer.patientId ? viewer.patientId : input.patientId;

    if (viewer.role === 'PATIENT' && viewer.patientId && input.patientId !== viewer.patientId) {
      return {
        statusCode: 403,
        ok: false,
        error: 'HTTP 403 Forbidden: Patients can only book appointments for their own account.',
      };
    }

    const patient = this.state.patients.find((p) => p.id === resolvedPatientId);
    const doctor = this.state.doctors.find((d) => d.id === input.doctorId);
    if (!patient || !doctor) {
      return { statusCode: 404, ok: false, error: 'Selected patient or doctor not found.' };
    }

    if (!doctor.slots.includes(input.slotTime)) {
      return { statusCode: 400, ok: false, error: 'Selected time slot is invalid for this doctor.' };
    }

    const activeCount = this.state.appointments.filter(
      (a) =>
        a.patientId === patient.id &&
        (a.status === 'REQUESTED' || a.status === 'CONFIRMED' || a.status === 'CHECKED_IN')
    ).length;

    const validation = validateSlotBookingInput({
      durationMinutes: Number(input.durationMinutes),
      activeBookingsCount: activeCount,
      patientPhone: input.phoneOverride ?? patient.phone,
    });

    if (!validation.valid) {
      return { statusCode: validation.statusCode, ok: false, error: validation.error };
    }

    const slotConflict = this.state.appointments.find(
      (a) =>
        a.doctorId === doctor.id &&
        a.slotTime === input.slotTime &&
        a.status !== 'CANCELLED' &&
        a.status !== 'NO_SHOW'
    );

    if (slotConflict) {
      return {
        statusCode: 409,
        ok: false,
        error: `Slot Conflict (HTTP 409): ${doctor.name} at ${input.slotTime} is already reserved. Select another open slot.`,
      };
    }

    const feeBreakdown = new BillingContext({
      baseFeePkr: doctor.feePkr,
      hasValidInsurance: patient.hasValidInsurance,
      urgencyLevel: 2,
    }).computeFee({
      baseFeePkr: doctor.feePkr,
      hasValidInsurance: patient.hasValidInsurance,
      urgencyLevel: 2,
    });

    const id = `APT-${1001 + this.state.appointments.length}`;
    const ctx = new AppointmentContext('REQUESTED');
    ctx.confirm();

    const record: AppointmentRecord = {
      id,
      patientId: patient.id,
      patientName: patient.name,
      doctorId: doctor.id,
      doctorName: doctor.name,
      department: doctor.department,
      slotTime: input.slotTime,
      durationMinutes: Number(input.durationMinutes),
      status: ctx.getStatus(),
      urgencyLevel: 2,
      queueLabel: 'Level 2 · Routine Queue',
      feePkr: feeBreakdown.payablePkr,
      feeStrategy: feeBreakdown.strategyName,
      notes: (input.notes?.trim() || 'Outpatient consultation').slice(0, 200),
      createdAt: new Date().toISOString(),
    };

    const receipt = resolvePaymentAdapter(input.paymentMethod).charge({
      appointmentId: id,
      patientName: patient.name,
      amountPkr: feeBreakdown.payablePkr,
    });

    const notifier = NotificationDispatcherFactory.createNotifier(input.channel);
    const dispatch = notifier.send({
      appointmentId: id,
      recipientName: patient.name,
      recipientContact: input.phoneOverride ?? patient.phone,
      message: `PulseCare OPD: Booking ${id} with ${doctor.name} (${input.slotTime}) confirmed. Fee: PKR ${feeBreakdown.payablePkr}.`,
    });

    this.state.appointments.push(record);
    this.state.receipts.push(receipt);
    this.state.notifications.push(dispatch);
    this.addAudit(
      'APPOINTMENT_BOOKED',
      viewer.email,
      `${id} booked with ${doctor.name} (${input.slotTime}) via ${receipt.gateway}; ${feeBreakdown.strategyName}.`
    );
    this.saveToDisk();

    return {
      statusCode: 201,
      ok: true,
      appointment: record,
      receipt,
      dispatch,
      feeBreakdown,
    };
  }

  transitionAppointment(
    appointmentId: string,
    action: 'confirm' | 'checkIn' | 'startConsult' | 'complete' | 'cancel' | 'markNoShow',
    viewer: AuthViewer
  ) {
    const appt = this.state.appointments.find((a) => a.id === appointmentId);
    if (!appt) {
      return { statusCode: 404, ok: false, error: 'Appointment not found.' };
    }

    if (viewer.role === 'PATIENT') {
      if (appt.patientId !== viewer.patientId) {
        return {
          statusCode: 403,
          ok: false,
          error: 'HTTP 403 Forbidden: You can only modify your own appointments.',
        };
      }
      if (action !== 'cancel') {
        return {
          statusCode: 403,
          ok: false,
          error: 'HTTP 403 Forbidden: Only clinic staff can check in or advance consultation states.',
        };
      }
    }

    if (
      (action === 'startConsult' || action === 'complete') &&
      viewer.role !== 'DOCTOR' &&
      viewer.role !== 'ADMIN'
    ) {
      return {
        statusCode: 403,
        ok: false,
        error: 'HTTP 403 Forbidden: Only Doctor or Admin role can start or complete consultations.',
      };
    }

    const ctx = new AppointmentContext(appt.status);
    try {
      ctx[action]();
      appt.status = ctx.getStatus();
      if (ctx.slotLockReleased) {
        appt.queueLabel = `${appt.status === 'CANCELLED' ? 'Cancelled' : 'No-Show'} (Lock Released)`;
        const patient = this.state.patients.find((p) => p.id === appt.patientId);
        if (patient) {
          const dispatch = NotificationDispatcherFactory.createNotifier('SMS').send({
            appointmentId: appt.id,
            recipientName: patient.name,
            recipientContact: patient.phone,
            message: `PulseCare OPD: Appointment ${appt.id} has been marked ${appt.status} and slot released.`,
          });
          this.state.notifications.push(dispatch);
        }
      }
      this.addAudit(
        'STATE_TRANSITION',
        viewer.email,
        `${appt.id} transitioned via ${action}() -> ${appt.status}.`
      );
      this.saveToDisk();
      return { statusCode: 200, ok: true, appointment: appt };
    } catch (err) {
      if (err instanceof InvalidTransitionError) {
        return { statusCode: 409, ok: false, error: `HTTP 409 Conflict: ${err.message}` };
      }
      return { statusCode: 400, ok: false, error: 'Invalid state transition.' };
    }
  }

  submitTriage(
    input: {
      appointmentId: string;
      spo2: number;
      heartRate: number;
      temperatureC: number;
      chestPain: boolean;
    },
    viewer: AuthViewer
  ) {
    if (viewer.role !== 'NURSE' && viewer.role !== 'DOCTOR') {
      return {
        statusCode: 403,
        ok: false,
        error:
          'HTTP 403 Forbidden: Only authenticated Nurse or Doctor roles can submit triage vitals (TC-11).',
      };
    }

    const appt = this.state.appointments.find((a) => a.id === input.appointmentId);
    if (!appt) {
      return { statusCode: 404, ok: false, error: 'Appointment not found.' };
    }
    if (appt.status === 'CANCELLED' || appt.status === 'COMPLETED' || appt.status === 'NO_SHOW') {
      return {
        statusCode: 409,
        ok: false,
        error: `Cannot score triage for appointment in ${appt.status} state.`,
      };
    }

    const triage = scoreTriageVitals({
      spo2: Number(input.spo2),
      heartRate: Number(input.heartRate),
      temperatureC: Number(input.temperatureC),
      chestPain: Boolean(input.chestPain),
    });

    if (!triage.valid) {
      return { statusCode: 400, ok: false, error: triage.error };
    }

    if (appt.status === 'CONFIRMED' || appt.status === 'REQUESTED') {
      const ctx = new AppointmentContext(appt.status);
      if (appt.status === 'REQUESTED') ctx.confirm();
      ctx.checkIn();
      appt.status = ctx.getStatus();
    }

    appt.urgencyLevel = triage.urgencyLevel;
    appt.queueLabel = triage.queueLabel;

    if (triage.urgencyLevel === 5) {
      const emergencyFee = new BillingContext({
        hasValidInsurance: false,
        urgencyLevel: 5,
      }).computeFee({ hasValidInsurance: false, urgencyLevel: 5 });
      appt.feePkr = emergencyFee.payablePkr;
      appt.feeStrategy = emergencyFee.strategyName;

      const alert = NotificationDispatcherFactory.createNotifier('IN_APP').send({
        appointmentId: appt.id,
        recipientName: appt.doctorName,
        recipientContact: appt.doctorName,
        message: `EMERGENCY PREEMPTION: ${appt.patientName} (${appt.id}) scored Level 5 (SpO2 ${input.spo2}%). Placed at index #1.`,
      });
      this.state.notifications.push(alert);
    }

    this.addAudit(
      'TRIAGE_SCORED',
      viewer.email,
      `${appt.id} scored ${triage.queueLabel} (SpO2 ${input.spo2}%, HR ${input.heartRate} bpm).`
    );
    this.saveToDisk();

    return { statusCode: 200, ok: true, appointment: appt, triage };
  }

  issuePrescription(
    input: {
      appointmentId: string;
      medicationName: string;
      dosage: string;
      instructions: string;
      overrideReason?: string;
      idempotencyKey?: string;
    },
    viewer: AuthViewer
  ) {
    if (viewer.role !== 'DOCTOR') {
      return {
        statusCode: 403,
        ok: false,
        error: 'HTTP 403 Forbidden: Only an attending Doctor can sign digital prescriptions.',
      };
    }

    if (input.idempotencyKey) {
      const existing = this.state.prescriptions.find(
        (rx) => rx.idempotencyKey === input.idempotencyKey
      );
      if (existing) {
        return {
          statusCode: 200,
          ok: true,
          deduplicated: true,
          prescription: existing,
        };
      }
    }

    const appt = this.state.appointments.find((a) => a.id === input.appointmentId);
    if (!appt) {
      return { statusCode: 404, ok: false, error: 'Appointment not found.' };
    }
    if (
      appt.status !== 'CHECKED_IN' &&
      appt.status !== 'IN_CONSULTATION' &&
      appt.status !== 'COMPLETED'
    ) {
      return {
        statusCode: 409,
        ok: false,
        error: `Patient must be Checked In or In Consultation before issuing prescription (current: ${appt.status}).`,
      };
    }

    const patient = this.state.patients.find((p) => p.id === appt.patientId);
    if (!patient) {
      return { statusCode: 404, ok: false, error: 'Patient record not found.' };
    }

    if (!input.medicationName.trim() || !input.dosage.trim()) {
      return { statusCode: 400, ok: false, error: 'Medication name and dosage are required.' };
    }

    const allergyCheck = checkPrescriptionAllergy(
      patient.allergies,
      input.medicationName,
      input.overrideReason
    );

    if (!allergyCheck.allowed) {
      return {
        statusCode: 409,
        ok: false,
        allergyConflict: allergyCheck.conflictAllergy,
        error: allergyCheck.warning,
      };
    }

    const rx: PrescriptionRecord = {
      id: `RX-${201 + this.state.prescriptions.length}`,
      appointmentId: appt.id,
      patientId: patient.id,
      patientName: patient.name,
      doctorName: appt.doctorName,
      medicationName: input.medicationName.trim().slice(0, 120),
      dosage: input.dosage.trim().slice(0, 80),
      instructions: (input.instructions.trim() || 'Take as directed after meals.').slice(0, 240),
      overrideReason: input.overrideReason?.trim().slice(0, 160) || undefined,
      idempotencyKey: input.idempotencyKey,
      issuedAt: new Date().toISOString(),
    };

    if (appt.status === 'CHECKED_IN' || appt.status === 'IN_CONSULTATION') {
      const ctx = new AppointmentContext(appt.status);
      ctx.complete();
      appt.status = ctx.getStatus();
    }

    this.state.prescriptions.push(rx);
    this.addAudit(
      'PRESCRIPTION_ISSUED',
      viewer.email,
      `Issued ${rx.id} (${rx.medicationName}) for ${patient.name}.`
    );
    this.saveToDisk();

    return {
      statusCode: 201,
      ok: true,
      prescription: rx,
      warning: allergyCheck.warning,
    };
  }

  getPrescriptionById(rxId: string, viewer: AuthViewer) {
    const rx = this.state.prescriptions.find((r) => r.id === rxId);
    if (!rx) {
      return { statusCode: 404, ok: false, error: 'Prescription not found.' };
    }

    if (viewer.role === 'PATIENT' && rx.patientId !== viewer.patientId) {
      this.addAudit(
        'IDOR_BLOCKED',
        viewer.email,
        `Blocked unauthorized read attempt on ${rxId} belonging to ${rx.patientId}.`
      );
      this.saveToDisk();
      return {
        statusCode: 403,
        ok: false,
        error: 'HTTP 403 Forbidden: Broken Object Level Authorization guard blocked access to another patient’s prescription.',
      };
    }

    return { statusCode: 200, ok: true, prescription: rx };
  }

  exportDailyCsv(): string {
    const header = [
      'AppointmentID',
      'Patient',
      'Doctor',
      'Department',
      'SlotTime',
      'DurationMin',
      'Status',
      'UrgencyLevel',
      'FeePKR',
      'FeeStrategy',
    ].join(',');

    const rows = this.state.appointments.map((a) =>
      [
        sanitizeCsvCell(a.id),
        sanitizeCsvCell(a.patientName),
        sanitizeCsvCell(a.doctorName),
        sanitizeCsvCell(a.department),
        sanitizeCsvCell(a.slotTime),
        sanitizeCsvCell(a.durationMinutes),
        sanitizeCsvCell(a.status),
        sanitizeCsvCell(a.urgencyLevel),
        sanitizeCsvCell(a.feePkr),
        sanitizeCsvCell(a.feeStrategy),
      ].join(',')
    );

    return [header, ...rows].join('\n');
  }
}
