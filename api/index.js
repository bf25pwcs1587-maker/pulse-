// src/clinic/createClinicApp.ts
import express from "express";

// src/clinic/repository.ts
import fs from "fs";
import os from "os";
import path from "path";
import crypto2 from "crypto";

// src/clinic/clinicRules.ts
var CLINIC_RULES = {
  MIN_SLOT_MINUTES: 15,
  MAX_SLOT_MINUTES: 60,
  MAX_ACTIVE_BOOKINGS: 3,
  STANDARD_FEE_PKR: 2e3,
  INSURANCE_COVERAGE_PCT: 0.7,
  MAX_LOGIN_ATTEMPTS: 3,
  LOCKOUT_MINUTES: 15
};
function validateSlotBookingInput(input) {
  if (!Number.isFinite(input.durationMinutes) || input.durationMinutes < CLINIC_RULES.MIN_SLOT_MINUTES || input.durationMinutes > CLINIC_RULES.MAX_SLOT_MINUTES) {
    return {
      valid: false,
      statusCode: 400,
      error: `Consultation duration must be between ${CLINIC_RULES.MIN_SLOT_MINUTES} and ${CLINIC_RULES.MAX_SLOT_MINUTES} minutes.`
    };
  }
  const digitsOnly = input.patientPhone.replace(/\D/g, "");
  if (digitsOnly.length !== 11 || !digitsOnly.startsWith("03")) {
    return {
      valid: false,
      statusCode: 400,
      error: "Patient mobile number must be a valid 11-digit Pakistani number (e.g. 03001234567)."
    };
  }
  if (input.activeBookingsCount >= CLINIC_RULES.MAX_ACTIVE_BOOKINGS) {
    return {
      valid: false,
      statusCode: 422,
      error: `Maximum ${CLINIC_RULES.MAX_ACTIVE_BOOKINGS} active appointments allowed per patient.`
    };
  }
  return { valid: true, statusCode: 200 };
}
function scoreTriageVitals(vitals) {
  if (!Number.isFinite(vitals.spo2) || vitals.spo2 < 50 || vitals.spo2 > 100) {
    return {
      valid: false,
      urgencyLevel: 1,
      queueLabel: "Invalid",
      error: "Oxygen saturation (SpO2) must be between 50% and 100%."
    };
  }
  if (!Number.isFinite(vitals.heartRate) || vitals.heartRate < 30 || vitals.heartRate > 240) {
    return {
      valid: false,
      urgencyLevel: 1,
      queueLabel: "Invalid",
      error: "Heart rate must be between 30 and 240 bpm."
    };
  }
  if (!Number.isFinite(vitals.temperatureC) || vitals.temperatureC < 34 || vitals.temperatureC > 43) {
    return {
      valid: false,
      urgencyLevel: 1,
      queueLabel: "Invalid",
      error: "Body temperature must be between 34.0\xB0C and 43.0\xB0C."
    };
  }
  if (vitals.spo2 <= 90 || vitals.chestPain || vitals.heartRate > 130) {
    return {
      valid: true,
      urgencyLevel: 5,
      queueLabel: "Level 5 \xB7 Immediate Red Queue"
    };
  }
  if (vitals.temperatureC >= 39.5 || vitals.heartRate > 115) {
    return {
      valid: true,
      urgencyLevel: 4,
      queueLabel: "Level 4 \xB7 Urgent Priority"
    };
  }
  if (vitals.temperatureC >= 38.2 || vitals.heartRate > 100) {
    return {
      valid: true,
      urgencyLevel: 3,
      queueLabel: "Level 3 \xB7 Elevated Priority"
    };
  }
  return {
    valid: true,
    urgencyLevel: 2,
    queueLabel: "Level 2 \xB7 Routine Queue"
  };
}
var ALLERGY_CROSS_MAP = {
  penicillin: ["amoxicillin", "ampicillin", "augmentin", "penicillin"],
  sulfa: ["bactrim", "sulfamethoxazole", "cotrimoxazole"],
  nsaid: ["ibuprofen", "naproxen", "diclofenac", "aspirin"]
};
function checkPrescriptionAllergy(patientAllergies, medicationName, overrideReason) {
  const normalizedMed = medicationName.trim().toLowerCase();
  for (const allergy of patientAllergies) {
    const key = allergy.trim().toLowerCase();
    const relatedDrugs = ALLERGY_CROSS_MAP[key] ?? [key];
    const matched = relatedDrugs.some((drug) => normalizedMed.includes(drug));
    if (matched) {
      if (overrideReason && overrideReason.trim().length >= 5) {
        return {
          allowed: true,
          conflictAllergy: allergy,
          warning: `Allergy conflict (${allergy}) overridden by attending physician.`
        };
      }
      return {
        allowed: false,
        conflictAllergy: allergy,
        warning: `Clinical Allergy Warning: "${medicationName}" conflicts with patient's documented "${allergy}" allergy. Enter an explicit override reason to sign.`
      };
    }
  }
  return { allowed: true };
}

// src/clinic/patterns.ts
var SmsReminderNotifier = class {
  constructor() {
    this.channel = "SMS";
  }
  send(payload) {
    return {
      id: `NTF-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
      appointmentId: payload.appointmentId,
      channel: this.channel,
      provider: "Twilio SMS Adapter",
      recipient: payload.recipientContact,
      message: payload.message,
      sentAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
};
var EmailReminderNotifier = class {
  constructor() {
    this.channel = "EMAIL";
  }
  send(payload) {
    return {
      id: `NTF-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
      appointmentId: payload.appointmentId,
      channel: this.channel,
      provider: "Nodemailer SMTP Adapter",
      recipient: payload.recipientContact,
      message: payload.message,
      sentAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
};
var InAppPushNotifier = class {
  constructor() {
    this.channel = "IN_APP";
  }
  send(payload) {
    return {
      id: `NTF-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
      appointmentId: payload.appointmentId,
      channel: this.channel,
      provider: "PulseCare OPD Portal Feed",
      recipient: payload.recipientName,
      message: payload.message,
      sentAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
};
var NotificationDispatcherFactory = class {
  static createNotifier(channel) {
    switch (channel) {
      case "SMS":
        return new SmsReminderNotifier();
      case "EMAIL":
        return new EmailReminderNotifier();
      case "IN_APP":
        return new InAppPushNotifier();
    }
  }
};
var JazzCashAdapter = class {
  charge(intent) {
    const ppAmountPaisa = String(intent.amountPkr * 100);
    const txnRef = `JC-${ppAmountPaisa}-${intent.appointmentId}`;
    return {
      receiptId: `RCP-${Date.now().toString().slice(-6)}`,
      appointmentId: intent.appointmentId,
      gateway: "JazzCash Mobile Wallet Adapter",
      amountPkr: intent.amountPkr,
      externalReference: txnRef,
      status: intent.amountPkr === 0 ? "WAIVED" : "PAID",
      settledAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
};
var StripeSandboxAdapter = class {
  charge(intent) {
    const piRef = `pi_sandbox_${intent.appointmentId.toLowerCase()}`;
    return {
      receiptId: `RCP-${Date.now().toString().slice(-6)}`,
      appointmentId: intent.appointmentId,
      gateway: "Stripe Sandbox Card Adapter",
      amountPkr: intent.amountPkr,
      externalReference: piRef,
      status: intent.amountPkr === 0 ? "WAIVED" : "PAID",
      settledAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
};
var CashDeskAdapter = class {
  charge(intent) {
    return {
      receiptId: `RCP-${Date.now().toString().slice(-6)}`,
      appointmentId: intent.appointmentId,
      gateway: "Clinic Reception Cash Desk",
      amountPkr: intent.amountPkr,
      externalReference: `CASH-${intent.appointmentId}`,
      status: intent.amountPkr === 0 ? "WAIVED" : "PAID",
      settledAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
};
function resolvePaymentAdapter(method) {
  if (method === "JAZZCASH") return new JazzCashAdapter();
  if (method === "STRIPE") return new StripeSandboxAdapter();
  return new CashDeskAdapter();
}
var StandardVisitFeeStrategy = class {
  calculateFee(ctx) {
    const base = ctx.baseFeePkr ?? CLINIC_RULES.STANDARD_FEE_PKR;
    return {
      strategyName: "StandardVisitFeeStrategy",
      baseFeePkr: base,
      discountPkr: 0,
      payablePkr: base,
      reason: "Standard outpatient specialist consultation fee"
    };
  }
};
var InsuranceCopayFeeStrategy = class {
  calculateFee(ctx) {
    const base = ctx.baseFeePkr ?? CLINIC_RULES.STANDARD_FEE_PKR;
    const discount = Math.round(base * CLINIC_RULES.INSURANCE_COVERAGE_PCT);
    return {
      strategyName: "InsuranceCopayFeeStrategy",
      baseFeePkr: base,
      discountPkr: discount,
      payablePkr: base - discount,
      reason: "70% verified insurance co-pay coverage applied"
    };
  }
};
var EmergencyTriageFeeStrategy = class {
  calculateFee(ctx) {
    const base = ctx.baseFeePkr ?? CLINIC_RULES.STANDARD_FEE_PKR;
    return {
      strategyName: "EmergencyTriageFeeStrategy",
      baseFeePkr: base,
      discountPkr: base,
      payablePkr: 0,
      reason: "Level-5 emergency triage: upfront co-pay waived to prevent treatment delay"
    };
  }
};
var BillingContext = class {
  constructor(ctx) {
    if (ctx.urgencyLevel >= 5) {
      this.strategy = new EmergencyTriageFeeStrategy();
    } else if (ctx.hasValidInsurance) {
      this.strategy = new InsuranceCopayFeeStrategy();
    } else {
      this.strategy = new StandardVisitFeeStrategy();
    }
  }
  computeFee(ctx) {
    return this.strategy.calculateFee(ctx);
  }
};
var InvalidTransitionError = class extends Error {
  constructor(message) {
    super(message);
    this.statusCode = 409;
    this.name = "InvalidTransitionError";
  }
};
var AppointmentContext = class _AppointmentContext {
  constructor(initialStatus = "REQUESTED") {
    this.slotLockReleased = false;
    this.state = _AppointmentContext.fromStatus(initialStatus);
  }
  static fromStatus(status) {
    switch (status) {
      case "REQUESTED":
        return new RequestedState();
      case "CONFIRMED":
        return new ConfirmedState();
      case "CHECKED_IN":
        return new CheckedInState();
      case "IN_CONSULTATION":
        return new InConsultationState();
      case "COMPLETED":
        return new CompletedState();
      case "CANCELLED":
        return new CancelledState();
      case "NO_SHOW":
        return new NoShowState();
    }
  }
  setState(next) {
    this.state = next;
  }
  getStatus() {
    return this.state.code;
  }
  confirm() {
    this.state.confirm(this);
  }
  checkIn() {
    this.state.checkIn(this);
  }
  startConsult() {
    this.state.startConsult(this);
  }
  complete() {
    this.state.complete(this);
  }
  cancel() {
    this.state.cancel(this);
  }
  markNoShow() {
    this.state.markNoShow(this);
  }
};
var BaseAppointmentState = class {
  confirm(_ctx) {
    throw new InvalidTransitionError(`Cannot confirm an appointment in ${this.code} state.`);
  }
  checkIn(_ctx) {
    throw new InvalidTransitionError(`Cannot check in an appointment in ${this.code} state.`);
  }
  startConsult(_ctx) {
    throw new InvalidTransitionError(`Cannot start consultation from ${this.code} state.`);
  }
  complete(_ctx) {
    throw new InvalidTransitionError(`Cannot complete an appointment in ${this.code} state.`);
  }
  cancel(_ctx) {
    throw new InvalidTransitionError(`Cannot cancel an appointment in ${this.code} state.`);
  }
  markNoShow(_ctx) {
    throw new InvalidTransitionError(`Cannot mark No-Show from ${this.code} state.`);
  }
};
var RequestedState = class extends BaseAppointmentState {
  constructor() {
    super(...arguments);
    this.code = "REQUESTED";
  }
  confirm(ctx) {
    ctx.setState(new ConfirmedState());
  }
  cancel(ctx) {
    ctx.slotLockReleased = true;
    ctx.setState(new CancelledState());
  }
};
var ConfirmedState = class extends BaseAppointmentState {
  constructor() {
    super(...arguments);
    this.code = "CONFIRMED";
  }
  checkIn(ctx) {
    ctx.setState(new CheckedInState());
  }
  cancel(ctx) {
    ctx.slotLockReleased = true;
    ctx.setState(new CancelledState());
  }
  markNoShow(ctx) {
    ctx.slotLockReleased = true;
    ctx.setState(new NoShowState());
  }
};
var CheckedInState = class extends BaseAppointmentState {
  constructor() {
    super(...arguments);
    this.code = "CHECKED_IN";
  }
  startConsult(ctx) {
    ctx.setState(new InConsultationState());
  }
  complete(ctx) {
    ctx.setState(new CompletedState());
  }
};
var InConsultationState = class extends BaseAppointmentState {
  constructor() {
    super(...arguments);
    this.code = "IN_CONSULTATION";
  }
  complete(ctx) {
    ctx.setState(new CompletedState());
  }
};
var CompletedState = class extends BaseAppointmentState {
  constructor() {
    super(...arguments);
    this.code = "COMPLETED";
  }
};
var CancelledState = class extends BaseAppointmentState {
  constructor() {
    super(...arguments);
    this.code = "CANCELLED";
  }
  checkIn() {
    throw new InvalidTransitionError("Cannot check in a cancelled visit.");
  }
};
var NoShowState = class extends BaseAppointmentState {
  constructor() {
    super(...arguments);
    this.code = "NO_SHOW";
  }
};

// src/clinic/security.ts
import crypto from "crypto";
var EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32);
function getSigningSecret() {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 16) {
    return Buffer.from(configured, "utf8");
  }
  return EPHEMERAL_FALLBACK_SECRET;
}
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  if (typeof password !== "string" || typeof storedHash !== "string") return false;
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!/^[0-9a-f]{32}$/i.test(salt) || !/^[0-9a-f]{128}$/i.test(expectedHex)) {
    return false;
  }
  try {
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, "hex");
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}
var VALID_ROLES = /* @__PURE__ */ new Set(["PATIENT", "NURSE", "DOCTOR", "ADMIN"]);
var revokedTokenJtis = /* @__PURE__ */ new Map();
function pruneRevokedTokens(nowSec) {
  for (const [jti, exp] of revokedTokenJtis.entries()) {
    if (exp <= nowSec) {
      revokedTokenJtis.delete(jti);
    }
  }
}
function signSessionToken(payload, ttlSeconds = 60 * 60 * 4) {
  const nowSec = Math.floor(Date.now() / 1e3);
  const claims = {
    ...payload,
    jti: crypto.randomBytes(12).toString("hex"),
    iat: nowSec,
    exp: nowSec + ttlSeconds
  };
  const encodedBody = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const signature = crypto.createHmac("sha256", getSigningSecret()).update(encodedBody).digest("base64url");
  return `${encodedBody}.${signature}`;
}
function verifySessionToken(token) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encodedBody, providedSig] = parts;
  if (!encodedBody || !providedSig) return null;
  const expectedSig = crypto.createHmac("sha256", getSigningSecret()).update(encodedBody).digest("base64url");
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encodedBody, "base64url").toString("utf8"));
    const nowSec = Math.floor(Date.now() / 1e3);
    pruneRevokedTokens(nowSec);
    if (!parsed.exp || typeof parsed.exp !== "number" || parsed.exp <= nowSec) return null;
    if (!parsed.jti || typeof parsed.jti !== "string") return null;
    if (revokedTokenJtis.has(parsed.jti)) return null;
    if (!parsed.email || typeof parsed.email !== "string") return null;
    if (!parsed.role || !VALID_ROLES.has(parsed.role)) return null;
    return parsed;
  } catch {
    return null;
  }
}
function revokeSessionToken(token) {
  const claims = verifySessionToken(token);
  if (!claims) return false;
  pruneRevokedTokens(Math.floor(Date.now() / 1e3));
  revokedTokenJtis.set(claims.jti, claims.exp);
  return true;
}
function sanitizeCsvCell(value) {
  const raw = String(value);
  const needsPrefix = /^[=+\-@\t\r]/.test(raw);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

// src/clinic/seedData.ts
function createInitialSeedState() {
  const doctors = [
    {
      id: "D-01",
      name: "Dr. Sarah Malik",
      department: "Cardiology",
      room: "OPD-102",
      feePkr: 2e3,
      slots: ["09:00 AM", "09:30 AM", "10:00 AM", "10:15 AM", "11:00 AM", "11:30 AM"]
    },
    {
      id: "D-02",
      name: "Dr. Usman Qureshi",
      department: "Internal Medicine",
      room: "OPD-105",
      feePkr: 2e3,
      slots: ["09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:15 AM"]
    },
    {
      id: "D-03",
      name: "Dr. Ayesha Siddiqui",
      department: "Pediatrics",
      room: "OPD-108",
      feePkr: 2e3,
      slots: ["09:15 AM", "10:00 AM", "10:45 AM", "11:30 AM"]
    }
  ];
  const patients = [
    {
      id: "P-101",
      name: "Sana Mir",
      phone: "03001234567",
      age: 34,
      hasValidInsurance: true,
      insurancePlan: "StateLife Gold (70% Co-Pay)",
      allergies: ["Penicillin"]
    },
    {
      id: "P-102",
      name: "Kamran Raza",
      phone: "03219876543",
      age: 51,
      hasValidInsurance: false,
      allergies: []
    },
    {
      id: "P-103",
      name: "Nadia Hussain",
      phone: "03334567890",
      age: 27,
      hasValidInsurance: true,
      insurancePlan: "EFU Campus Care (70% Co-Pay)",
      allergies: ["NSAID"]
    }
  ];
  const appointments = [
    {
      id: "APT-1001",
      patientId: "P-101",
      patientName: "Sana Mir",
      doctorId: "D-01",
      doctorName: "Dr. Sarah Malik",
      department: "Cardiology",
      slotTime: "09:00 AM",
      durationMinutes: 15,
      status: "CHECKED_IN",
      urgencyLevel: 2,
      queueLabel: "Level 2 \xB7 Routine Queue",
      feePkr: 600,
      feeStrategy: "InsuranceCopayFeeStrategy",
      notes: "Routine blood pressure follow-up",
      createdAt: new Date(Date.now() - 45 * 6e4).toISOString()
    },
    {
      id: "APT-1002",
      patientId: "P-102",
      patientName: "Kamran Raza",
      doctorId: "D-01",
      doctorName: "Dr. Sarah Malik",
      department: "Cardiology",
      slotTime: "09:30 AM",
      durationMinutes: 30,
      status: "CONFIRMED",
      urgencyLevel: 2,
      queueLabel: "Level 2 \xB7 Routine Queue",
      feePkr: 2e3,
      feeStrategy: "StandardVisitFeeStrategy",
      notes: "Palpitations screening",
      createdAt: new Date(Date.now() - 30 * 6e4).toISOString()
    },
    {
      id: "APT-1003",
      patientId: "P-103",
      patientName: "Nadia Hussain",
      doctorId: "D-02",
      doctorName: "Dr. Usman Qureshi",
      department: "Internal Medicine",
      slotTime: "09:00 AM",
      durationMinutes: 15,
      status: "CANCELLED",
      urgencyLevel: 1,
      queueLabel: "Cancelled (Lock Released)",
      feePkr: 600,
      feeStrategy: "InsuranceCopayFeeStrategy",
      notes: "Cancelled prior to check-in (available for TC-15 guard check)",
      createdAt: new Date(Date.now() - 90 * 6e4).toISOString()
    }
  ];
  const receipts = [
    {
      receiptId: "RCP-901001",
      appointmentId: "APT-1001",
      gateway: "JazzCash Mobile Wallet Adapter",
      amountPkr: 600,
      externalReference: "JC-60000-APT-1001",
      status: "PAID",
      settledAt: new Date(Date.now() - 45 * 6e4).toISOString()
    },
    {
      receiptId: "RCP-901002",
      appointmentId: "APT-1002",
      gateway: "Stripe Sandbox Card Adapter",
      amountPkr: 2e3,
      externalReference: "pi_sandbox_apt-1002",
      status: "PAID",
      settledAt: new Date(Date.now() - 30 * 6e4).toISOString()
    }
  ];
  const notifications = [
    {
      id: "NTF-1001",
      channel: "SMS",
      provider: "Twilio SMS Adapter",
      recipient: "03001234567",
      message: "PulseCare OPD: Appointment APT-1001 with Dr. Sarah Malik at 09:00 AM confirmed.",
      sentAt: new Date(Date.now() - 45 * 6e4).toISOString()
    }
  ];
  const prescriptions = [
    {
      id: "RX-200",
      appointmentId: "APT-1003",
      patientId: "P-103",
      patientName: "Nadia Hussain",
      doctorName: "Dr. Usman Qureshi",
      medicationName: "Paracetamol 500mg",
      dosage: "1 tab TID \xD7 3 days",
      instructions: "Take after meals for mild fever; avoid NSAIDs due to documented allergy.",
      issuedAt: new Date(Date.now() - 80 * 6e4).toISOString()
    }
  ];
  const auditLogs = [
    {
      id: "LOG-01",
      event: "SYSTEM_SEEDED",
      actor: "System",
      detail: "PulseCare OPD morning OPD schedule initialized with 3 specialists, 3 patients, and scrypt-hashed accounts.",
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    }
  ];
  const accounts = [
    {
      email: "patient@clinicsync.pk",
      passwordHash: hashPassword("ClinicUser123!"),
      name: "Sana Mir",
      role: "PATIENT",
      patientId: "P-101",
      failedAttempts: 0,
      lockedUntilMs: null
    },
    {
      email: "nurse@clinicsync.pk",
      passwordHash: hashPassword("NurseTriage123!"),
      name: "Nurse Hina",
      role: "NURSE",
      failedAttempts: 0,
      lockedUntilMs: null
    },
    {
      email: "doctor@clinicsync.pk",
      passwordHash: hashPassword("DoctorRx123!"),
      name: "Dr. Sarah Malik",
      role: "DOCTOR",
      failedAttempts: 0,
      lockedUntilMs: null
    }
  ];
  return {
    doctors,
    patients,
    appointments,
    receipts,
    notifications,
    prescriptions,
    auditLogs,
    accounts,
    adminPasscodeHash: null,
    adminFailedAttempts: 0,
    adminLockedUntilMs: null
  };
}

// src/clinic/repository.ts
var ClinicRepository = class {
  constructor(options = {}) {
    if (options.persistPath === null) {
      this.persistPath = null;
    } else {
      const isServerless = Boolean(
        process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NOW_REGION
      );
      const baseDir = isServerless ? path.join(os.tmpdir(), "pulsecare-opd-data") : path.resolve(process.cwd(), ".data");
      const target = options.persistPath ? path.resolve(baseDir, options.persistPath) : path.resolve(baseDir, "clinicsync-store.json");
      if (!target.startsWith(baseDir + path.sep)) {
        throw new Error("Invalid persistence path outside .data directory.");
      }
      this.persistPath = target;
    }
    this.state = this.loadOrSeed();
  }
  loadOrSeed() {
    if (this.persistPath && fs.existsSync(this.persistPath)) {
      try {
        const raw = fs.readFileSync(this.persistPath, "utf8");
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.doctors) && Array.isArray(parsed.accounts)) {
          return parsed;
        }
      } catch {
      }
    }
    const seeded = createInitialSeedState();
    this.saveToDisk(seeded);
    return seeded;
  }
  saveToDisk(stateToSave = this.state) {
    if (!this.persistPath) return;
    try {
      const dir = path.dirname(this.persistPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true, mode: 448 });
      }
      const tmpPath = `${this.persistPath}.${process.pid}.${crypto2.randomBytes(6).toString("hex")}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(stateToSave, null, 2), {
        encoding: "utf8",
        mode: 384
      });
      fs.renameSync(tmpPath, this.persistPath);
    } catch {
    }
  }
  reset(actor = "Admin") {
    const existingAdminHash = this.state.adminPasscodeHash;
    this.state = createInitialSeedState();
    this.state.adminPasscodeHash = existingAdminHash;
    this.addAudit("DEMO_RESET", actor, "PulseCare OPD schedule restored to clean initial seed.");
    this.saveToDisk();
    return this.getSnapshot({ email: "admin@clinicsync.pk", name: actor, role: "ADMIN" });
  }
  getSnapshot(viewer) {
    const isStaff = viewer?.role === "ADMIN" || viewer?.role === "DOCTOR" || viewer?.role === "NURSE";
    const ownAppointmentIds = new Set(
      viewer?.role === "PATIENT" && viewer.patientId ? this.state.appointments.filter((a) => a.patientId === viewer.patientId).map((a) => a.id) : []
    );
    const sortedAppointments = [...this.state.appointments].sort((a, b) => {
      const activeRank = (s) => s === "CHECKED_IN" || s === "IN_CONSULTATION" ? 0 : s === "CONFIRMED" || s === "REQUESTED" ? 1 : 2;
      const rankDiff = activeRank(a.status) - activeRank(b.status);
      if (rankDiff !== 0) return rankDiff;
      if (b.urgencyLevel !== a.urgencyLevel) return b.urgencyLevel - a.urgencyLevel;
      return a.createdAt.localeCompare(b.createdAt);
    }).map((appt) => {
      if (isStaff || viewer?.role === "PATIENT" && appt.patientId === viewer.patientId) {
        return appt;
      }
      return {
        ...appt,
        patientId: "Protected",
        patientName: "Reserved Slot",
        notes: "Confidential clinical visit"
      };
    });
    const visiblePrescriptions = [...this.state.prescriptions].reverse().map((rx) => {
      if (!viewer) {
        return {
          id: rx.id,
          appointmentId: rx.appointmentId,
          patientId: "Protected",
          patientName: "Protected Patient",
          doctorName: rx.doctorName,
          medicationName: "Protected Clinical Record (Sign in to inspect)",
          dosage: "Protected",
          instructions: "Protected by patient privacy RBAC.",
          issuedAt: rx.issuedAt
        };
      }
      if (viewer.role === "PATIENT" && rx.patientId !== viewer.patientId) {
        return {
          id: rx.id,
          appointmentId: rx.appointmentId,
          patientId: "Protected",
          patientName: "Another Patient",
          doctorName: rx.doctorName,
          medicationName: "Restricted (Belongs to another patient)",
          dosage: "Restricted",
          instructions: "IDOR protection active: you may only inspect your own prescriptions.",
          issuedAt: rx.issuedAt
        };
      }
      return rx;
    });
    const visiblePatients = this.state.patients.map((p) => {
      if (isStaff || viewer?.role === "PATIENT" && p.id === viewer.patientId) {
        return p;
      }
      return {
        ...p,
        name: "Protected Patient",
        phone: `${p.phone.slice(0, 4)}\u2022\u2022\u2022\u2022\u2022\u2022\u2022`,
        allergies: [],
        insurancePlan: p.hasValidInsurance ? "Verified Insurance Plan" : void 0
      };
    });
    const visibleReceipts = isStaff ? [...this.state.receipts].reverse() : viewer?.role === "PATIENT" ? [...this.state.receipts].filter((r) => ownAppointmentIds.has(r.appointmentId)).reverse() : [];
    const visibleNotifications = isStaff ? [...this.state.notifications].reverse() : viewer?.role === "PATIENT" ? [...this.state.notifications].filter(
      (n) => n.appointmentId ? ownAppointmentIds.has(n.appointmentId) : [...ownAppointmentIds].some((id) => n.message.includes(id))
    ).reverse() : [];
    const visibleAuditLogs = isStaff ? [...this.state.auditLogs].reverse().slice(0, 25) : [...this.state.auditLogs].filter((log) => {
      if (viewer?.role === "PATIENT" && log.actor === viewer.email) {
        return true;
      }
      return log.event !== "LOGIN_FAILED" && log.event !== "ACCOUNT_LOCKED" && log.event !== "ADMIN_LOGIN_FAILED" && log.event !== "IDOR_BLOCKED";
    }).reverse().slice(0, 25).map((log) => ({
      ...log,
      actor: viewer?.role === "PATIENT" && log.actor === viewer.email ? log.actor : "System Security Guard"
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
      adminConfigured: Boolean(process.env.ADMIN_PASSCODE || this.state.adminPasscodeHash)
    };
  }
  addAudit(event, actor, detail) {
    this.state.auditLogs.push({
      id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
      event,
      actor,
      detail,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
    if (this.state.auditLogs.length > 250) {
      this.state.auditLogs.splice(0, this.state.auditLogs.length - 250);
    }
  }
  authenticate(email, password) {
    const account = this.state.accounts.find(
      (a) => a.email.toLowerCase() === email.trim().toLowerCase()
    );
    if (!account) {
      return { statusCode: 401, ok: false, error: "Invalid email or password." };
    }
    const now = Date.now();
    if (account.lockedUntilMs && account.lockedUntilMs > now) {
      const minsLeft = Math.ceil((account.lockedUntilMs - now) / 6e4);
      return {
        statusCode: 423,
        ok: false,
        lockedUntilMs: account.lockedUntilMs,
        error: `Account locked after ${CLINIC_RULES.MAX_LOGIN_ATTEMPTS} consecutive failed attempts. Try again in ${minsLeft} minute(s).`
      };
    }
    if (account.lockedUntilMs && account.lockedUntilMs <= now) {
      account.lockedUntilMs = null;
      account.failedAttempts = 0;
    }
    if (!verifyPassword(password, account.passwordHash)) {
      account.failedAttempts += 1;
      if (account.failedAttempts >= CLINIC_RULES.MAX_LOGIN_ATTEMPTS) {
        account.lockedUntilMs = now + CLINIC_RULES.LOCKOUT_MINUTES * 60 * 1e3;
        this.addAudit(
          "ACCOUNT_LOCKED",
          account.email,
          `Account locked for ${CLINIC_RULES.LOCKOUT_MINUTES} minutes after ${account.failedAttempts} consecutive wrong passwords (AC-01 / TC-12).`
        );
        this.saveToDisk();
        return {
          statusCode: 423,
          ok: false,
          failedAttempts: account.failedAttempts,
          lockedUntilMs: account.lockedUntilMs,
          error: `Account locked for ${CLINIC_RULES.LOCKOUT_MINUTES} minutes due to ${CLINIC_RULES.MAX_LOGIN_ATTEMPTS} failed login attempts.`
        };
      }
      this.addAudit(
        "LOGIN_FAILED",
        account.email,
        `Invalid password attempt ${account.failedAttempts}/${CLINIC_RULES.MAX_LOGIN_ATTEMPTS}.`
      );
      this.saveToDisk();
      return {
        statusCode: 401,
        ok: false,
        failedAttempts: account.failedAttempts,
        error: `Invalid password (${account.failedAttempts}/${CLINIC_RULES.MAX_LOGIN_ATTEMPTS} attempts before 15-min lockout).`
      };
    }
    account.failedAttempts = 0;
    account.lockedUntilMs = null;
    const token = signSessionToken({
      email: account.email,
      name: account.name,
      role: account.role,
      patientId: account.patientId
    });
    this.addAudit("LOGIN_SUCCESS", account.email, `Signed session issued for ${account.role}.`);
    this.saveToDisk();
    return {
      statusCode: 200,
      ok: true,
      token,
      user: {
        email: account.email,
        name: account.name,
        role: account.role,
        patientId: account.patientId
      }
    };
  }
  registerPatient(input) {
    const cleanName = input.name.trim();
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanPhone = input.phone.replace(/\D/g, "");
    if (cleanName.length < 2 || cleanName.length > 80) {
      return { statusCode: 400, ok: false, error: "Patient full name must be 2\u201380 characters." };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { statusCode: 400, ok: false, error: "Enter a valid email address." };
    }
    if (input.password.length < 8) {
      return { statusCode: 400, ok: false, error: "Password must be at least 8 characters long." };
    }
    if (cleanPhone.length !== 11 || !cleanPhone.startsWith("03")) {
      return {
        statusCode: 400,
        ok: false,
        error: "Phone must be a valid 11-digit Pakistani mobile number (03XXXXXXXXX)."
      };
    }
    if (!Number.isFinite(input.age) || input.age < 1 || input.age > 120) {
      return { statusCode: 400, ok: false, error: "Age must be between 1 and 120 years." };
    }
    if (this.state.accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
      return { statusCode: 409, ok: false, error: "An account with this email already exists." };
    }
    const patientId = `P-${104 + this.state.patients.length}`;
    this.state.patients.push({
      id: patientId,
      name: cleanName,
      phone: cleanPhone,
      age: Math.round(input.age),
      hasValidInsurance: Boolean(input.hasValidInsurance),
      insurancePlan: input.hasValidInsurance ? "Verified Campus Health Plan (70%)" : void 0,
      allergies: input.allergies.map((a) => a.trim()).filter(Boolean)
    });
    this.state.accounts.push({
      email: cleanEmail,
      passwordHash: hashPassword(input.password),
      name: cleanName,
      role: "PATIENT",
      patientId,
      failedAttempts: 0,
      lockedUntilMs: null
    });
    const token = signSessionToken({
      email: cleanEmail,
      name: cleanName,
      role: "PATIENT",
      patientId
    });
    this.addAudit("PATIENT_REGISTERED", cleanEmail, `Registered patient ${patientId} (${cleanName}).`);
    this.saveToDisk();
    return {
      statusCode: 201,
      ok: true,
      token,
      user: {
        email: cleanEmail,
        name: cleanName,
        role: "PATIENT",
        patientId
      }
    };
  }
  authenticateOrClaimAdmin(passcode) {
    const trimmed = passcode.trim();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const now = Date.now();
    if (this.state.adminLockedUntilMs && this.state.adminLockedUntilMs > now) {
      const minsLeft = Math.ceil((this.state.adminLockedUntilMs - now) / 6e4);
      return {
        statusCode: 423,
        ok: false,
        error: `Admin portal locked after repeated invalid passcodes. Try again in ${minsLeft} minute(s).`
      };
    }
    if (envPasscode) {
      const providedBuf = Buffer.from(trimmed, "utf8");
      const expectedBuf = Buffer.from(envPasscode, "utf8");
      const matches = providedBuf.length === expectedBuf.length && crypto2.timingSafeEqual(providedBuf, expectedBuf);
      if (!matches) {
        this.state.adminFailedAttempts += 1;
        if (this.state.adminFailedAttempts >= CLINIC_RULES.MAX_LOGIN_ATTEMPTS) {
          this.state.adminLockedUntilMs = now + CLINIC_RULES.LOCKOUT_MINUTES * 60 * 1e3;
        }
        this.addAudit("ADMIN_LOGIN_FAILED", "Admin", "Invalid ADMIN_PASSCODE attempt.");
        this.saveToDisk();
        return {
          statusCode: this.state.adminLockedUntilMs ? 423 : 401,
          ok: false,
          error: this.state.adminLockedUntilMs ? "Admin access locked for 15 minutes after 3 failed attempts." : "Invalid Admin passcode."
        };
      }
      this.state.adminFailedAttempts = 0;
      this.state.adminLockedUntilMs = null;
    } else if (!this.state.adminPasscodeHash) {
      if (trimmed.length < 8) {
        return {
          statusCode: 400,
          ok: false,
          error: "Initial Admin passcode must be at least 8 characters."
        };
      }
      this.state.adminPasscodeHash = hashPassword(trimmed);
      this.state.adminFailedAttempts = 0;
      this.addAudit("ADMIN_CLAIMED", "Admin", "Initial Admin passcode claimed and scrypt-hashed.");
    } else {
      if (!verifyPassword(trimmed, this.state.adminPasscodeHash)) {
        this.state.adminFailedAttempts += 1;
        if (this.state.adminFailedAttempts >= CLINIC_RULES.MAX_LOGIN_ATTEMPTS) {
          this.state.adminLockedUntilMs = now + CLINIC_RULES.LOCKOUT_MINUTES * 60 * 1e3;
        }
        this.addAudit("ADMIN_LOGIN_FAILED", "Admin", "Invalid claimed Admin passcode.");
        this.saveToDisk();
        return {
          statusCode: this.state.adminLockedUntilMs ? 423 : 401,
          ok: false,
          error: this.state.adminLockedUntilMs ? "Admin access locked for 15 minutes after 3 failed attempts." : "Invalid Admin passcode."
        };
      }
      this.state.adminFailedAttempts = 0;
      this.state.adminLockedUntilMs = null;
    }
    const token = signSessionToken({
      email: "admin@clinicsync.pk",
      name: "Talha Mahmood (Clinic Admin)",
      role: "ADMIN"
    });
    this.addAudit("ADMIN_LOGIN_SUCCESS", "Admin", "Authenticated as Clinic Admin.");
    this.saveToDisk();
    return {
      statusCode: 200,
      ok: true,
      token,
      user: {
        email: "admin@clinicsync.pk",
        name: "Talha Mahmood (Clinic Admin)",
        role: "ADMIN"
      }
    };
  }
  bookAppointment(input, viewer) {
    const allowedMethods = ["JAZZCASH", "STRIPE", "CASH"];
    const allowedChannels = ["SMS", "EMAIL", "IN_APP"];
    if (!allowedMethods.includes(input.paymentMethod)) {
      return { statusCode: 400, ok: false, error: "Unsupported payment method." };
    }
    if (!allowedChannels.includes(input.channel)) {
      return { statusCode: 400, ok: false, error: "Unsupported notification channel." };
    }
    const resolvedPatientId = viewer.role === "PATIENT" && viewer.patientId ? viewer.patientId : input.patientId;
    if (viewer.role === "PATIENT" && viewer.patientId && input.patientId !== viewer.patientId) {
      return {
        statusCode: 403,
        ok: false,
        error: "HTTP 403 Forbidden: Patients can only book appointments for their own account."
      };
    }
    const patient = this.state.patients.find((p) => p.id === resolvedPatientId);
    const doctor = this.state.doctors.find((d) => d.id === input.doctorId);
    if (!patient || !doctor) {
      return { statusCode: 404, ok: false, error: "Selected patient or doctor not found." };
    }
    if (!doctor.slots.includes(input.slotTime)) {
      return { statusCode: 400, ok: false, error: "Selected time slot is invalid for this doctor." };
    }
    const activeCount = this.state.appointments.filter(
      (a) => a.patientId === patient.id && (a.status === "REQUESTED" || a.status === "CONFIRMED" || a.status === "CHECKED_IN")
    ).length;
    const validation = validateSlotBookingInput({
      durationMinutes: Number(input.durationMinutes),
      activeBookingsCount: activeCount,
      patientPhone: input.phoneOverride ?? patient.phone
    });
    if (!validation.valid) {
      return { statusCode: validation.statusCode, ok: false, error: validation.error };
    }
    const slotConflict = this.state.appointments.find(
      (a) => a.doctorId === doctor.id && a.slotTime === input.slotTime && a.status !== "CANCELLED" && a.status !== "NO_SHOW"
    );
    if (slotConflict) {
      return {
        statusCode: 409,
        ok: false,
        error: `Slot Conflict (HTTP 409): ${doctor.name} at ${input.slotTime} is already reserved. Select another open slot.`
      };
    }
    const feeBreakdown = new BillingContext({
      baseFeePkr: doctor.feePkr,
      hasValidInsurance: patient.hasValidInsurance,
      urgencyLevel: 2
    }).computeFee({
      baseFeePkr: doctor.feePkr,
      hasValidInsurance: patient.hasValidInsurance,
      urgencyLevel: 2
    });
    const id = `APT-${1001 + this.state.appointments.length}`;
    const ctx = new AppointmentContext("REQUESTED");
    ctx.confirm();
    const record = {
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
      queueLabel: "Level 2 \xB7 Routine Queue",
      feePkr: feeBreakdown.payablePkr,
      feeStrategy: feeBreakdown.strategyName,
      notes: (input.notes?.trim() || "Outpatient consultation").slice(0, 200),
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const receipt = resolvePaymentAdapter(input.paymentMethod).charge({
      appointmentId: id,
      patientName: patient.name,
      amountPkr: feeBreakdown.payablePkr
    });
    const notifier = NotificationDispatcherFactory.createNotifier(input.channel);
    const dispatch = notifier.send({
      appointmentId: id,
      recipientName: patient.name,
      recipientContact: input.phoneOverride ?? patient.phone,
      message: `PulseCare OPD: Booking ${id} with ${doctor.name} (${input.slotTime}) confirmed. Fee: PKR ${feeBreakdown.payablePkr}.`
    });
    this.state.appointments.push(record);
    this.state.receipts.push(receipt);
    this.state.notifications.push(dispatch);
    this.addAudit(
      "APPOINTMENT_BOOKED",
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
      feeBreakdown
    };
  }
  transitionAppointment(appointmentId, action, viewer) {
    const appt = this.state.appointments.find((a) => a.id === appointmentId);
    if (!appt) {
      return { statusCode: 404, ok: false, error: "Appointment not found." };
    }
    if (viewer.role === "PATIENT") {
      if (appt.patientId !== viewer.patientId) {
        return {
          statusCode: 403,
          ok: false,
          error: "HTTP 403 Forbidden: You can only modify your own appointments."
        };
      }
      if (action !== "cancel") {
        return {
          statusCode: 403,
          ok: false,
          error: "HTTP 403 Forbidden: Only clinic staff can check in or advance consultation states."
        };
      }
    }
    if ((action === "startConsult" || action === "complete") && viewer.role !== "DOCTOR" && viewer.role !== "ADMIN") {
      return {
        statusCode: 403,
        ok: false,
        error: "HTTP 403 Forbidden: Only Doctor or Admin role can start or complete consultations."
      };
    }
    const ctx = new AppointmentContext(appt.status);
    try {
      ctx[action]();
      appt.status = ctx.getStatus();
      if (ctx.slotLockReleased) {
        appt.queueLabel = `${appt.status === "CANCELLED" ? "Cancelled" : "No-Show"} (Lock Released)`;
        const patient = this.state.patients.find((p) => p.id === appt.patientId);
        if (patient) {
          const dispatch = NotificationDispatcherFactory.createNotifier("SMS").send({
            appointmentId: appt.id,
            recipientName: patient.name,
            recipientContact: patient.phone,
            message: `PulseCare OPD: Appointment ${appt.id} has been marked ${appt.status} and slot released.`
          });
          this.state.notifications.push(dispatch);
        }
      }
      this.addAudit(
        "STATE_TRANSITION",
        viewer.email,
        `${appt.id} transitioned via ${action}() -> ${appt.status}.`
      );
      this.saveToDisk();
      return { statusCode: 200, ok: true, appointment: appt };
    } catch (err) {
      if (err instanceof InvalidTransitionError) {
        return { statusCode: 409, ok: false, error: `HTTP 409 Conflict: ${err.message}` };
      }
      return { statusCode: 400, ok: false, error: "Invalid state transition." };
    }
  }
  submitTriage(input, viewer) {
    if (viewer.role !== "NURSE" && viewer.role !== "DOCTOR") {
      return {
        statusCode: 403,
        ok: false,
        error: "HTTP 403 Forbidden: Only authenticated Nurse or Doctor roles can submit triage vitals (TC-11)."
      };
    }
    const appt = this.state.appointments.find((a) => a.id === input.appointmentId);
    if (!appt) {
      return { statusCode: 404, ok: false, error: "Appointment not found." };
    }
    if (appt.status === "CANCELLED" || appt.status === "COMPLETED" || appt.status === "NO_SHOW") {
      return {
        statusCode: 409,
        ok: false,
        error: `Cannot score triage for appointment in ${appt.status} state.`
      };
    }
    const triage = scoreTriageVitals({
      spo2: Number(input.spo2),
      heartRate: Number(input.heartRate),
      temperatureC: Number(input.temperatureC),
      chestPain: Boolean(input.chestPain)
    });
    if (!triage.valid) {
      return { statusCode: 400, ok: false, error: triage.error };
    }
    if (appt.status === "CONFIRMED" || appt.status === "REQUESTED") {
      const ctx = new AppointmentContext(appt.status);
      if (appt.status === "REQUESTED") ctx.confirm();
      ctx.checkIn();
      appt.status = ctx.getStatus();
    }
    appt.urgencyLevel = triage.urgencyLevel;
    appt.queueLabel = triage.queueLabel;
    if (triage.urgencyLevel === 5) {
      const emergencyFee = new BillingContext({
        hasValidInsurance: false,
        urgencyLevel: 5
      }).computeFee({ hasValidInsurance: false, urgencyLevel: 5 });
      appt.feePkr = emergencyFee.payablePkr;
      appt.feeStrategy = emergencyFee.strategyName;
      const alert = NotificationDispatcherFactory.createNotifier("IN_APP").send({
        appointmentId: appt.id,
        recipientName: appt.doctorName,
        recipientContact: appt.doctorName,
        message: `EMERGENCY PREEMPTION: ${appt.patientName} (${appt.id}) scored Level 5 (SpO2 ${input.spo2}%). Placed at index #1.`
      });
      this.state.notifications.push(alert);
    }
    this.addAudit(
      "TRIAGE_SCORED",
      viewer.email,
      `${appt.id} scored ${triage.queueLabel} (SpO2 ${input.spo2}%, HR ${input.heartRate} bpm).`
    );
    this.saveToDisk();
    return { statusCode: 200, ok: true, appointment: appt, triage };
  }
  issuePrescription(input, viewer) {
    if (viewer.role !== "DOCTOR") {
      return {
        statusCode: 403,
        ok: false,
        error: "HTTP 403 Forbidden: Only an attending Doctor can sign digital prescriptions."
      };
    }
    if (input.idempotencyKey) {
      const existing = this.state.prescriptions.find(
        (rx2) => rx2.idempotencyKey === input.idempotencyKey
      );
      if (existing) {
        return {
          statusCode: 200,
          ok: true,
          deduplicated: true,
          prescription: existing
        };
      }
    }
    const appt = this.state.appointments.find((a) => a.id === input.appointmentId);
    if (!appt) {
      return { statusCode: 404, ok: false, error: "Appointment not found." };
    }
    if (appt.status !== "CHECKED_IN" && appt.status !== "IN_CONSULTATION" && appt.status !== "COMPLETED") {
      return {
        statusCode: 409,
        ok: false,
        error: `Patient must be Checked In or In Consultation before issuing prescription (current: ${appt.status}).`
      };
    }
    const patient = this.state.patients.find((p) => p.id === appt.patientId);
    if (!patient) {
      return { statusCode: 404, ok: false, error: "Patient record not found." };
    }
    if (!input.medicationName.trim() || !input.dosage.trim()) {
      return { statusCode: 400, ok: false, error: "Medication name and dosage are required." };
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
        error: allergyCheck.warning
      };
    }
    const rx = {
      id: `RX-${201 + this.state.prescriptions.length}`,
      appointmentId: appt.id,
      patientId: patient.id,
      patientName: patient.name,
      doctorName: appt.doctorName,
      medicationName: input.medicationName.trim().slice(0, 120),
      dosage: input.dosage.trim().slice(0, 80),
      instructions: (input.instructions.trim() || "Take as directed after meals.").slice(0, 240),
      overrideReason: input.overrideReason?.trim().slice(0, 160) || void 0,
      idempotencyKey: input.idempotencyKey,
      issuedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    if (appt.status === "CHECKED_IN" || appt.status === "IN_CONSULTATION") {
      const ctx = new AppointmentContext(appt.status);
      ctx.complete();
      appt.status = ctx.getStatus();
    }
    this.state.prescriptions.push(rx);
    this.addAudit(
      "PRESCRIPTION_ISSUED",
      viewer.email,
      `Issued ${rx.id} (${rx.medicationName}) for ${patient.name}.`
    );
    this.saveToDisk();
    return {
      statusCode: 201,
      ok: true,
      prescription: rx,
      warning: allergyCheck.warning
    };
  }
  getPrescriptionById(rxId, viewer) {
    const rx = this.state.prescriptions.find((r) => r.id === rxId);
    if (!rx) {
      return { statusCode: 404, ok: false, error: "Prescription not found." };
    }
    if (viewer.role === "PATIENT" && rx.patientId !== viewer.patientId) {
      this.addAudit(
        "IDOR_BLOCKED",
        viewer.email,
        `Blocked unauthorized read attempt on ${rxId} belonging to ${rx.patientId}.`
      );
      this.saveToDisk();
      return {
        statusCode: 403,
        ok: false,
        error: "HTTP 403 Forbidden: Broken Object Level Authorization guard blocked access to another patient\u2019s prescription."
      };
    }
    return { statusCode: 200, ok: true, prescription: rx };
  }
  exportDailyCsv() {
    const header = [
      "AppointmentID",
      "Patient",
      "Doctor",
      "Department",
      "SlotTime",
      "DurationMin",
      "Status",
      "UrgencyLevel",
      "FeePKR",
      "FeeStrategy"
    ].join(",");
    const rows = this.state.appointments.map(
      (a) => [
        sanitizeCsvCell(a.id),
        sanitizeCsvCell(a.patientName),
        sanitizeCsvCell(a.doctorName),
        sanitizeCsvCell(a.department),
        sanitizeCsvCell(a.slotTime),
        sanitizeCsvCell(a.durationMinutes),
        sanitizeCsvCell(a.status),
        sanitizeCsvCell(a.urgencyLevel),
        sanitizeCsvCell(a.feePkr),
        sanitizeCsvCell(a.feeStrategy)
      ].join(",")
    );
    return [header, ...rows].join("\n");
  }
};

// src/clinic/createClinicApp.ts
function createRateLimiter(maxRequests, windowMs) {
  const buckets = /* @__PURE__ */ new Map();
  return (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    const recent = (buckets.get(ip) ?? []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        ok: false,
        error: "Too many requests. Please wait a moment and try again."
      });
      return;
    }
    recent.push(now);
    buckets.set(ip, recent);
    next();
  };
}
function extractViewer(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice("Bearer ".length).trim();
  const claims = verifySessionToken(token);
  if (!claims) return null;
  return {
    email: claims.email,
    name: claims.name,
    role: claims.role,
    patientId: claims.patientId
  };
}
function requireAuth(req, res, next) {
  const viewer = extractViewer(req);
  if (!viewer) {
    res.status(401).json({
      ok: false,
      error: "Authentication required. Sign in with a valid account to perform this action."
    });
    return;
  }
  res.locals.viewer = viewer;
  next();
}
var VALID_ACTIONS = /* @__PURE__ */ new Set([
  "confirm",
  "checkIn",
  "startConsult",
  "complete",
  "cancel",
  "markNoShow"
]);
var VALID_PAYMENT_METHODS = /* @__PURE__ */ new Set(["JAZZCASH", "STRIPE", "CASH"]);
var VALID_CHANNELS = /* @__PURE__ */ new Set(["SMS", "EMAIL", "IN_APP"]);
function createClinicApp() {
  const app2 = express();
  const repo = new ClinicRepository();
  app2.disable("x-powered-by");
  app2.set("trust proxy", 1);
  app2.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });
  app2.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Pragma", "no-cache");
    next();
  });
  app2.use(express.json({ limit: "100kb" }));
  app2.use((err, _req, res, next) => {
    if (err instanceof SyntaxError && "body" in err) {
      res.status(400).json({ ok: false, error: "Malformed JSON request body." });
      return;
    }
    next(err);
  });
  const authLimiter = createRateLimiter(30, 6e4);
  const bookingLimiter = createRateLimiter(40, 6e4);
  app2.get("/api/health", (_req, res) => {
    res.json({ status: "ok", service: "PulseCare OPD Modular Monolith API" });
  });
  app2.get("/api/clinic/state", (req, res) => {
    const viewer = extractViewer(req);
    res.json(repo.getSnapshot(viewer));
  });
  app2.post("/api/clinic/reset", requireAuth, (req, res) => {
    const viewer = res.locals.viewer;
    if (viewer.role !== "ADMIN") {
      res.status(403).json({
        ok: false,
        error: "HTTP 403 Forbidden: Only Clinic Admin can reset the clinic schedule."
      });
      return;
    }
    res.json(repo.reset(viewer.name));
  });
  app2.post("/api/auth/login", authLimiter, (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
      res.status(400).json({ ok: false, error: "Email and password must be valid text strings." });
      return;
    }
    const result = repo.authenticate(email, password);
    res.status(result.statusCode).json(result);
  });
  app2.post("/api/auth/logout", (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.slice("Bearer ".length).trim();
      revokeSessionToken(token);
    }
    res.json({ ok: true });
  });
  app2.post("/api/auth/register", authLimiter, (req, res) => {
    const {
      name,
      email,
      password,
      phone,
      age = 25,
      hasValidInsurance = false,
      allergies = []
    } = req.body ?? {};
    if (typeof name !== "string" || typeof email !== "string" || typeof password !== "string" || typeof phone !== "string") {
      res.status(400).json({ ok: false, error: "Registration fields must be valid text strings." });
      return;
    }
    const parsedAllergies = Array.isArray(allergies) ? allergies.filter((a) => typeof a === "string") : typeof allergies === "string" ? allergies.split(",").map((a) => a.trim()).filter(Boolean) : [];
    const result = repo.registerPatient({
      name,
      email,
      password,
      phone,
      age: Number(age),
      hasValidInsurance: Boolean(hasValidInsurance),
      allergies: parsedAllergies
    });
    res.status(result.statusCode).json({
      ...result,
      snapshot: result.ok ? repo.getSnapshot(
        result.user ? {
          email: result.user.email,
          name: result.user.name,
          role: result.user.role,
          patientId: result.user.patientId
        } : null
      ) : void 0
    });
  });
  app2.post("/api/auth/admin", authLimiter, (req, res) => {
    const { passcode } = req.body ?? {};
    if (typeof passcode !== "string") {
      res.status(400).json({ ok: false, error: "Admin passcode must be a valid text string." });
      return;
    }
    const result = repo.authenticateOrClaimAdmin(passcode);
    res.status(result.statusCode).json(result);
  });
  app2.post("/api/appointments", bookingLimiter, requireAuth, (req, res) => {
    const viewer = res.locals.viewer;
    const {
      patientId,
      doctorId,
      slotTime,
      durationMinutes,
      phoneOverride,
      paymentMethod = "JAZZCASH",
      channel = "SMS",
      notes
    } = req.body ?? {};
    if (typeof doctorId !== "string" || typeof slotTime !== "string" || patientId !== void 0 && typeof patientId !== "string" || phoneOverride !== void 0 && typeof phoneOverride !== "string" || notes !== void 0 && typeof notes !== "string") {
      res.status(400).json({ ok: false, error: "Invalid appointment booking payload format." });
      return;
    }
    if (!VALID_PAYMENT_METHODS.has(paymentMethod)) {
      res.status(400).json({ ok: false, error: "Unsupported payment method." });
      return;
    }
    if (!VALID_CHANNELS.has(channel)) {
      res.status(400).json({ ok: false, error: "Unsupported notification channel." });
      return;
    }
    const result = repo.bookAppointment(
      {
        patientId: patientId ?? viewer.patientId ?? "",
        doctorId,
        slotTime,
        durationMinutes: Number(durationMinutes ?? 15),
        phoneOverride,
        paymentMethod,
        channel,
        notes
      },
      viewer
    );
    res.status(result.statusCode).json({
      ...result,
      snapshot: repo.getSnapshot(viewer)
    });
  });
  app2.patch("/api/appointments/:id/transition", requireAuth, (req, res) => {
    const viewer = res.locals.viewer;
    const id = String(req.params.id ?? "");
    const action = req.body?.action;
    if (typeof action !== "string" || !VALID_ACTIONS.has(action)) {
      res.status(400).json({ ok: false, error: "Unsupported appointment transition action." });
      return;
    }
    const result = repo.transitionAppointment(
      id,
      action,
      viewer
    );
    res.status(result.statusCode).json({
      ...result,
      snapshot: repo.getSnapshot(viewer)
    });
  });
  app2.post("/api/triage", requireAuth, (req, res) => {
    const viewer = res.locals.viewer;
    const { appointmentId, spo2, heartRate, temperatureC, chestPain } = req.body ?? {};
    if (typeof appointmentId !== "string" || !appointmentId.trim()) {
      res.status(400).json({ ok: false, error: "Valid appointmentId is required." });
      return;
    }
    const result = repo.submitTriage(
      {
        appointmentId,
        spo2: Number(spo2),
        heartRate: Number(heartRate),
        temperatureC: Number(temperatureC),
        chestPain: Boolean(chestPain)
      },
      viewer
    );
    res.status(result.statusCode).json({
      ...result,
      snapshot: repo.getSnapshot(viewer)
    });
  });
  app2.post("/api/prescriptions", requireAuth, (req, res) => {
    const viewer = res.locals.viewer;
    const {
      appointmentId,
      medicationName,
      dosage,
      instructions = "",
      overrideReason,
      idempotencyKey
    } = req.body ?? {};
    if (typeof appointmentId !== "string" || typeof medicationName !== "string" || typeof dosage !== "string" || typeof instructions !== "string" || overrideReason !== void 0 && typeof overrideReason !== "string" || idempotencyKey !== void 0 && typeof idempotencyKey !== "string") {
      res.status(400).json({ ok: false, error: "Invalid prescription payload format." });
      return;
    }
    const result = repo.issuePrescription(
      {
        appointmentId,
        medicationName,
        dosage,
        instructions,
        overrideReason,
        idempotencyKey
      },
      viewer
    );
    res.status(result.statusCode).json({
      ...result,
      snapshot: repo.getSnapshot(viewer)
    });
  });
  app2.get("/api/prescriptions/:id", requireAuth, (req, res) => {
    const viewer = res.locals.viewer;
    const rxId = String(req.params.id ?? "");
    const result = repo.getPrescriptionById(rxId, viewer);
    res.status(result.statusCode).json({
      ...result,
      snapshot: repo.getSnapshot(viewer)
    });
  });
  app2.get("/api/reports/daily-csv", requireAuth, (_req, res) => {
    const viewer = res.locals.viewer;
    if (viewer.role !== "ADMIN" && viewer.role !== "DOCTOR" && viewer.role !== "NURSE") {
      res.status(403).json({
        ok: false,
        error: "HTTP 403 Forbidden: Only clinic staff or Admin can export daily queue CSV reports."
      });
      return;
    }
    const csv = repo.exportDailyCsv();
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="pulsecare-daily-queue.csv"');
    res.send(csv);
  });
  app2.use((_err, _req, res, _next) => {
    res.status(500).json({ ok: false, error: "Internal server error." });
  });
  return { app: app2, repo };
}

// src/clinic/vercelEntry.ts
var { app } = createClinicApp();
function normalizeVercelApiUrl(rawUrl, matchedPathHeader) {
  const urlStr = rawUrl || "/";
  if (urlStr.startsWith("/api/index")) {
    const parsed = new URL(urlStr, "http://localhost");
    const rewrittenPath = parsed.searchParams.get("__vc_path");
    if (rewrittenPath !== null) {
      parsed.searchParams.delete("__vc_path");
      const cleanSegment = rewrittenPath.replace(/^\/+/, "");
      if (cleanSegment.includes("..")) {
        return "/api/__invalid__";
      }
      const remainingQuery = parsed.searchParams.toString();
      return `/api/${cleanSegment}${remainingQuery ? `?${remainingQuery}` : ""}`;
    }
    const headerVal = Array.isArray(matchedPathHeader) ? matchedPathHeader[0] : matchedPathHeader;
    if (headerVal && headerVal.startsWith("/api/") && !headerVal.startsWith("/api/index")) {
      const remainingQuery = parsed.searchParams.toString();
      return `${headerVal}${remainingQuery ? `?${remainingQuery}` : ""}`;
    }
  }
  return urlStr;
}
function handler(req, res) {
  req.url = normalizeVercelApiUrl(req.url, req.headers["x-matched-path"]);
  return app(req, res);
}
export {
  handler as default,
  normalizeVercelApiUrl
};
