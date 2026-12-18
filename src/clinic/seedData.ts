import type { AppointmentStatus, UserRole } from './clinicRules.ts';
import type { DispatchReceipt, PaymentReceipt } from './patterns.ts';
import { hashPassword } from './security.ts';

export interface DoctorRecord {
  id: string;
  name: string;
  department: string;
  room: string;
  feePkr: number;
  slots: string[];
}

export interface PatientRecord {
  id: string;
  name: string;
  phone: string;
  age: number;
  hasValidInsurance: boolean;
  insurancePlan?: string;
  allergies: string[];
}

export interface AppointmentRecord {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  department: string;
  slotTime: string;
  durationMinutes: number;
  status: AppointmentStatus;
  urgencyLevel: number;
  queueLabel: string;
  feePkr: number;
  feeStrategy: string;
  notes: string;
  createdAt: string;
}

export interface PrescriptionRecord {
  id: string;
  appointmentId: string;
  patientId: string;
  patientName: string;
  doctorName: string;
  medicationName: string;
  dosage: string;
  instructions: string;
  overrideReason?: string;
  idempotencyKey?: string;
  issuedAt: string;
}

export interface SecurityAuditLog {
  id: string;
  event: string;
  actor: string;
  detail: string;
  timestamp: string;
}

export interface ClinicAccount {
  email: string;
  passwordHash: string;
  name: string;
  role: UserRole;
  patientId?: string;
  failedAttempts: number;
  lockedUntilMs: number | null;
}

export interface ClinicStoreState {
  doctors: DoctorRecord[];
  patients: PatientRecord[];
  appointments: AppointmentRecord[];
  receipts: PaymentReceipt[];
  notifications: DispatchReceipt[];
  prescriptions: PrescriptionRecord[];
  auditLogs: SecurityAuditLog[];
  accounts: ClinicAccount[];
  adminPasscodeHash: string | null;
  adminFailedAttempts: number;
  adminLockedUntilMs: number | null;
}

export function createInitialSeedState(): ClinicStoreState {
  const doctors: DoctorRecord[] = [
    {
      id: 'D-01',
      name: 'Dr. Sarah Malik',
      department: 'Cardiology',
      room: 'OPD-102',
      feePkr: 2000,
      slots: ['09:00 AM', '09:30 AM', '10:00 AM', '10:15 AM', '11:00 AM', '11:30 AM'],
    },
    {
      id: 'D-02',
      name: 'Dr. Usman Qureshi',
      department: 'Internal Medicine',
      room: 'OPD-105',
      feePkr: 2000,
      slots: ['09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:15 AM'],
    },
    {
      id: 'D-03',
      name: 'Dr. Ayesha Siddiqui',
      department: 'Pediatrics',
      room: 'OPD-108',
      feePkr: 2000,
      slots: ['09:15 AM', '10:00 AM', '10:45 AM', '11:30 AM'],
    },
  ];

  const patients: PatientRecord[] = [
    {
      id: 'P-101',
      name: 'Sana Mir',
      phone: '03001234567',
      age: 34,
      hasValidInsurance: true,
      insurancePlan: 'StateLife Gold (70% Co-Pay)',
      allergies: ['Penicillin'],
    },
    {
      id: 'P-102',
      name: 'Kamran Raza',
      phone: '03219876543',
      age: 51,
      hasValidInsurance: false,
      allergies: [],
    },
    {
      id: 'P-103',
      name: 'Nadia Hussain',
      phone: '03334567890',
      age: 27,
      hasValidInsurance: true,
      insurancePlan: 'EFU Campus Care (70% Co-Pay)',
      allergies: ['NSAID'],
    },
  ];

  const appointments: AppointmentRecord[] = [
    {
      id: 'APT-1001',
      patientId: 'P-101',
      patientName: 'Sana Mir',
      doctorId: 'D-01',
      doctorName: 'Dr. Sarah Malik',
      department: 'Cardiology',
      slotTime: '09:00 AM',
      durationMinutes: 15,
      status: 'CHECKED_IN',
      urgencyLevel: 2,
      queueLabel: 'Level 2 · Routine Queue',
      feePkr: 600,
      feeStrategy: 'InsuranceCopayFeeStrategy',
      notes: 'Routine blood pressure follow-up',
      createdAt: new Date(Date.now() - 45 * 60000).toISOString(),
    },
    {
      id: 'APT-1002',
      patientId: 'P-102',
      patientName: 'Kamran Raza',
      doctorId: 'D-01',
      doctorName: 'Dr. Sarah Malik',
      department: 'Cardiology',
      slotTime: '09:30 AM',
      durationMinutes: 30,
      status: 'CONFIRMED',
      urgencyLevel: 2,
      queueLabel: 'Level 2 · Routine Queue',
      feePkr: 2000,
      feeStrategy: 'StandardVisitFeeStrategy',
      notes: 'Palpitations screening',
      createdAt: new Date(Date.now() - 30 * 60000).toISOString(),
    },
    {
      id: 'APT-1003',
      patientId: 'P-103',
      patientName: 'Nadia Hussain',
      doctorId: 'D-02',
      doctorName: 'Dr. Usman Qureshi',
      department: 'Internal Medicine',
      slotTime: '09:00 AM',
      durationMinutes: 15,
      status: 'CANCELLED',
      urgencyLevel: 1,
      queueLabel: 'Cancelled (Lock Released)',
      feePkr: 600,
      feeStrategy: 'InsuranceCopayFeeStrategy',
      notes: 'Cancelled prior to check-in (available for TC-15 guard check)',
      createdAt: new Date(Date.now() - 90 * 60000).toISOString(),
    },
  ];

  const receipts: PaymentReceipt[] = [
    {
      receiptId: 'RCP-901001',
      appointmentId: 'APT-1001',
      gateway: 'JazzCash Mobile Wallet Adapter',
      amountPkr: 600,
      externalReference: 'JC-60000-APT-1001',
      status: 'PAID',
      settledAt: new Date(Date.now() - 45 * 60000).toISOString(),
    },
    {
      receiptId: 'RCP-901002',
      appointmentId: 'APT-1002',
      gateway: 'Stripe Sandbox Card Adapter',
      amountPkr: 2000,
      externalReference: 'pi_sandbox_apt-1002',
      status: 'PAID',
      settledAt: new Date(Date.now() - 30 * 60000).toISOString(),
    },
  ];

  const notifications: DispatchReceipt[] = [
    {
      id: 'NTF-1001',
      channel: 'SMS',
      provider: 'Twilio SMS Adapter',
      recipient: '03001234567',
      message: 'PulseCare OPD: Appointment APT-1001 with Dr. Sarah Malik at 09:00 AM confirmed.',
      sentAt: new Date(Date.now() - 45 * 60000).toISOString(),
    },
  ];

  const prescriptions: PrescriptionRecord[] = [
    {
      id: 'RX-200',
      appointmentId: 'APT-1003',
      patientId: 'P-103',
      patientName: 'Nadia Hussain',
      doctorName: 'Dr. Usman Qureshi',
      medicationName: 'Paracetamol 500mg',
      dosage: '1 tab TID × 3 days',
      instructions: 'Take after meals for mild fever; avoid NSAIDs due to documented allergy.',
      issuedAt: new Date(Date.now() - 80 * 60000).toISOString(),
    },
  ];

  const auditLogs: SecurityAuditLog[] = [
    {
      id: 'LOG-01',
      event: 'SYSTEM_SEEDED',
      actor: 'System',
      detail: 'PulseCare OPD morning OPD schedule initialized with 3 specialists, 3 patients, and scrypt-hashed accounts.',
      timestamp: new Date().toISOString(),
    },
  ];

  const accounts: ClinicAccount[] = [
    {
      email: 'patient@clinicsync.pk',
      passwordHash: hashPassword('ClinicUser123!'),
      name: 'Sana Mir',
      role: 'PATIENT',
      patientId: 'P-101',
      failedAttempts: 0,
      lockedUntilMs: null,
    },
    {
      email: 'nurse@clinicsync.pk',
      passwordHash: hashPassword('NurseTriage123!'),
      name: 'Nurse Hina',
      role: 'NURSE',
      failedAttempts: 0,
      lockedUntilMs: null,
    },
    {
      email: 'doctor@clinicsync.pk',
      passwordHash: hashPassword('DoctorRx123!'),
      name: 'Dr. Sarah Malik',
      role: 'DOCTOR',
      failedAttempts: 0,
      lockedUntilMs: null,
    },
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
    adminLockedUntilMs: null,
  };
}
