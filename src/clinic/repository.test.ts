import test from 'node:test';
import assert from 'node:assert/strict';
import { AuthViewer, ClinicRepository } from './repository.ts';
import {
  hashPassword,
  revokeSessionToken,
  sanitizeCsvCell,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './security.ts';

const PATIENT_VIEWER: AuthViewer = {
  email: 'patient@clinicsync.pk',
  name: 'Sana Mir',
  role: 'PATIENT',
  patientId: 'P-101',
};

const NURSE_VIEWER: AuthViewer = {
  email: 'nurse@clinicsync.pk',
  name: 'Nurse Hina',
  role: 'NURSE',
};

const DOCTOR_VIEWER: AuthViewer = {
  email: 'doctor@clinicsync.pk',
  name: 'Dr. Sarah Malik',
  role: 'DOCTOR',
};

const ADMIN_VIEWER: AuthViewer = {
  email: 'admin@clinicsync.pk',
  name: 'Talha Mahmood (Clinic Admin)',
  role: 'ADMIN',
};

test('ClinicRepository prevents concurrent double-booking with HTTP 409', () => {
  const repo = new ClinicRepository({ persistPath: null });
  const first = repo.bookAppointment(
    {
      patientId: 'P-101',
      doctorId: 'D-01',
      slotTime: '10:00 AM',
      durationMinutes: 15,
      paymentMethod: 'JAZZCASH',
      channel: 'SMS',
    },
    PATIENT_VIEWER
  );
  assert.equal(first.statusCode, 201);
  assert.equal(first.ok, true);

  const second = repo.bookAppointment(
    {
      patientId: 'P-102',
      doctorId: 'D-01',
      slotTime: '10:00 AM',
      durationMinutes: 15,
      paymentMethod: 'STRIPE',
      channel: 'EMAIL',
    },
    ADMIN_VIEWER
  );
  assert.equal(second.statusCode, 409);
  assert.equal(second.ok, false);
});

test('TC-12 / AC-01: locks account for 15 minutes after 3 consecutive wrong passwords and issues signed Bearer token', () => {
  const repo = new ClinicRepository({ persistPath: null });
  const validNurse = repo.authenticate('nurse@clinicsync.pk', 'NurseTriage123!');
  assert.equal(validNurse.statusCode, 200);
  assert.equal(validNurse.ok, true);
  assert.ok(validNurse.token);
  const claims = verifySessionToken(validNurse.token!);
  assert.equal(claims?.role, 'NURSE');

  const a1 = repo.authenticate('patient@clinicsync.pk', 'wrong1');
  const a2 = repo.authenticate('patient@clinicsync.pk', 'wrong2');
  const a3 = repo.authenticate('patient@clinicsync.pk', 'wrong3');
  assert.equal(a1.statusCode, 401);
  assert.equal(a2.statusCode, 401);
  assert.equal(a3.statusCode, 423);

  const evenCorrectNow = repo.authenticate('patient@clinicsync.pk', 'ClinicUser123!');
  assert.equal(evenCorrectNow.statusCode, 423);
});

test('TC-11 & R-04 & FR-10: enforces triage RBAC, deduplicates prescriptions, and exports CSV safely', () => {
  const repo = new ClinicRepository({ persistPath: null });
  const forbiddenTriage = repo.submitTriage(
    {
      appointmentId: 'APT-1001',
      spo2: 88,
      heartRate: 120,
      temperatureC: 37.5,
      chestPain: true,
    },
    PATIENT_VIEWER
  );
  assert.equal(forbiddenTriage.statusCode, 403);

  const emergencyTriage = repo.submitTriage(
    {
      appointmentId: 'APT-1002',
      spo2: 88,
      heartRate: 125,
      temperatureC: 37.6,
      chestPain: true,
    },
    NURSE_VIEWER
  );
  assert.equal(emergencyTriage.statusCode, 200);
  assert.equal(emergencyTriage.appointment?.urgencyLevel, 5);
  assert.equal(emergencyTriage.appointment?.feePkr, 0);

  const rx1 = repo.issuePrescription(
    {
      appointmentId: 'APT-1001',
      medicationName: 'Amlodipine',
      dosage: '5mg OD',
      instructions: 'Morning after breakfast',
      idempotencyKey: 'idem-key-1',
    },
    DOCTOR_VIEWER
  );
  assert.equal(rx1.statusCode, 201);

  const rxDup = repo.issuePrescription(
    {
      appointmentId: 'APT-1001',
      medicationName: 'Amlodipine',
      dosage: '5mg OD',
      instructions: 'Morning after breakfast',
      idempotencyKey: 'idem-key-1',
    },
    DOCTOR_VIEWER
  );
  assert.equal(rxDup.statusCode, 200);
  assert.equal(rxDup.deduplicated, true);

  const csv = repo.exportDailyCsv();
  assert.match(csv, /^AppointmentID,Patient,Doctor/);
  assert.match(csv, /APT-1001/);
  assert.equal(sanitizeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
});

test('Security: hashes passwords with scrypt, rejects tampered tokens, and blocks IDOR prescription reads', () => {
  const hashed = hashPassword('ClinicUser123!');
  assert.notEqual(hashed, 'ClinicUser123!');
  assert.equal(verifyPassword('ClinicUser123!', hashed), true);
  assert.equal(verifyPassword('WrongPass!', hashed), false);
  assert.equal(verifyPassword('any', 'not-a-valid-hex-hash'), false);

  const token = signSessionToken({
    email: 'doctor@clinicsync.pk',
    name: 'Dr. Sarah Malik',
    role: 'DOCTOR',
  });
  assert.equal(verifySessionToken(`${token}tampered`), null);

  // Server-side revocation immediately invalidates signed-out Bearer tokens
  assert.equal(revokeSessionToken(token), true);
  assert.equal(verifySessionToken(token), null);

  const repo = new ClinicRepository({ persistPath: null });
  // RX-200 belongs to Nadia Hussain (P-103); Sana Mir (P-101) must be blocked with 403
  const idorAttempt = repo.getPrescriptionById('RX-200', PATIENT_VIEWER);
  assert.equal(idorAttempt.statusCode, 403);
  assert.equal(idorAttempt.ok, false);

  const doctorRead = repo.getPrescriptionById('RX-200', DOCTOR_VIEWER);
  assert.equal(doctorRead.statusCode, 200);
  assert.equal(doctorRead.ok, true);
});

test('Security: supports patient self-registration and first-run Admin passcode claim with lockout', () => {
  const repo = new ClinicRepository({ persistPath: null });
  const reg = repo.registerPatient({
    name: 'Bilal Ahmed',
    email: 'bilal@example.pk',
    password: 'StrongPassword9!',
    phone: '03005559999',
    age: 26,
    hasValidInsurance: true,
    allergies: ['Sulfa'],
  });
  assert.equal(reg.statusCode, 201);
  assert.equal(reg.ok, true);
  assert.ok(reg.token);

  const duplicateEmail = repo.registerPatient({
    name: 'Bilal Duplicate',
    email: 'bilal@example.pk',
    password: 'StrongPassword9!',
    phone: '03005558888',
    age: 30,
    hasValidInsurance: false,
    allergies: [],
  });
  assert.equal(duplicateEmail.statusCode, 409);

  // First-run Admin passcode claim
  const shortClaim = repo.authenticateOrClaimAdmin('123');
  assert.equal(shortClaim.statusCode, 400);

  const claimed = repo.authenticateOrClaimAdmin('UET-Clinic-Admin-2026');
  assert.equal(claimed.statusCode, 200);
  assert.equal(claimed.user?.role, 'ADMIN');

  // Subsequent wrong attempts lock Admin portal after 3 strikes
  assert.equal(repo.authenticateOrClaimAdmin('bad1').statusCode, 401);
  assert.equal(repo.authenticateOrClaimAdmin('bad2').statusCode, 401);
  assert.equal(repo.authenticateOrClaimAdmin('bad3').statusCode, 423);
});

test('Security: enforces guest/patient snapshot privacy boundaries and rejects invalid booking adapters', () => {
  const repo = new ClinicRepository({ persistPath: null });

  const guestSnap = repo.getSnapshot(null) as Record<string, unknown>;
  assert.equal('accounts' in guestSnap, false);
  assert.equal((guestSnap.receipts as unknown[]).length, 0);
  assert.equal((guestSnap.notifications as unknown[]).length, 0);
  assert.ok((guestSnap.settledRevenuePkr as number) > 0);

  const guestAppts = guestSnap.appointments as Array<{ patientName: string; notes: string }>;
  assert.ok(guestAppts.every((a) => a.patientName === 'Reserved Slot'));
  assert.ok(guestAppts.every((a) => a.notes === 'Confidential clinical visit'));

  const patientSnap = repo.getSnapshot(PATIENT_VIEWER);
  assert.equal(
    patientSnap.appointments.some((a) => a.patientId === 'P-101' && a.patientName === 'Sana Mir'),
    true
  );
  assert.equal(
    patientSnap.appointments.some((a) => a.patientName === 'Nadia Hussain'),
    false
  );
  assert.equal(
    patientSnap.receipts.every((r) => r.appointmentId === 'APT-1001'),
    true
  );

  const badMethod = repo.bookAppointment(
    {
      patientId: 'P-101',
      doctorId: 'D-01',
      slotTime: '10:00 AM',
      durationMinutes: 15,
      paymentMethod: 'CRYPTO_INVALID' as never,
      channel: 'SMS',
    },
    PATIENT_VIEWER
  );
  assert.equal(badMethod.statusCode, 400);

  const badChannel = repo.bookAppointment(
    {
      patientId: 'P-101',
      doctorId: 'D-01',
      slotTime: '10:00 AM',
      durationMinutes: 15,
      paymentMethod: 'JAZZCASH',
      channel: 'FAX_INVALID' as never,
    },
    PATIENT_VIEWER
  );
  assert.equal(badChannel.statusCode, 400);
});

test('Vercel serverless URL normalizer restores rewritten /api/* paths safely', async () => {
  const { normalizeVercelApiUrl } = await import('./vercelEntry.ts');
  assert.equal(
    normalizeVercelApiUrl('/api/index?__vc_path=clinic/state'),
    '/api/clinic/state'
  );
  assert.equal(
    normalizeVercelApiUrl('/api/index?__vc_path=prescriptions/RX-200&view=print'),
    '/api/prescriptions/RX-200?view=print'
  );
  assert.equal(
    normalizeVercelApiUrl('/api/index', '/api/health'),
    '/api/health'
  );
  assert.equal(
    normalizeVercelApiUrl('/api/clinic/state?tab=1'),
    '/api/clinic/state?tab=1'
  );
  assert.equal(
    normalizeVercelApiUrl('/api/index?__vc_path=../../etc/passwd'),
    '/api/__invalid__'
  );
});
