export const CLINIC_RULES = {
  MIN_SLOT_MINUTES: 15,
  MAX_SLOT_MINUTES: 60,
  MAX_ACTIVE_BOOKINGS: 3,
  STANDARD_FEE_PKR: 2000,
  INSURANCE_COVERAGE_PCT: 0.7,
  MAX_LOGIN_ATTEMPTS: 3,
  LOCKOUT_MINUTES: 15,
} as const;

export type UserRole = 'PATIENT' | 'NURSE' | 'DOCTOR' | 'ADMIN';

export type AppointmentStatus =
  | 'REQUESTED'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'IN_CONSULTATION'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW';

export interface SlotValidationInput {
  durationMinutes: number;
  activeBookingsCount: number;
  patientPhone: string;
}

export interface SlotValidationResult {
  valid: boolean;
  statusCode: number;
  error?: string;
}

export function validateSlotBookingInput(input: SlotValidationInput): SlotValidationResult {
  if (
    !Number.isFinite(input.durationMinutes) ||
    input.durationMinutes < CLINIC_RULES.MIN_SLOT_MINUTES ||
    input.durationMinutes > CLINIC_RULES.MAX_SLOT_MINUTES
  ) {
    return {
      valid: false,
      statusCode: 400,
      error: `Consultation duration must be between ${CLINIC_RULES.MIN_SLOT_MINUTES} and ${CLINIC_RULES.MAX_SLOT_MINUTES} minutes.`,
    };
  }

  const digitsOnly = input.patientPhone.replace(/\D/g, '');
  if (digitsOnly.length !== 11 || !digitsOnly.startsWith('03')) {
    return {
      valid: false,
      statusCode: 400,
      error: 'Patient mobile number must be a valid 11-digit Pakistani number (e.g. 03001234567).',
    };
  }

  if (input.activeBookingsCount >= CLINIC_RULES.MAX_ACTIVE_BOOKINGS) {
    return {
      valid: false,
      statusCode: 422,
      error: `Maximum ${CLINIC_RULES.MAX_ACTIVE_BOOKINGS} active appointments allowed per patient.`,
    };
  }

  return { valid: true, statusCode: 200 };
}

export interface TriageVitalsInput {
  spo2: number;
  heartRate: number;
  temperatureC: number;
  chestPain: boolean;
}

export interface TriageScoreResult {
  valid: boolean;
  urgencyLevel: 1 | 2 | 3 | 4 | 5;
  queueLabel: string;
  error?: string;
}

export function scoreTriageVitals(vitals: TriageVitalsInput): TriageScoreResult {
  if (!Number.isFinite(vitals.spo2) || vitals.spo2 < 50 || vitals.spo2 > 100) {
    return {
      valid: false,
      urgencyLevel: 1,
      queueLabel: 'Invalid',
      error: 'Oxygen saturation (SpO2) must be between 50% and 100%.',
    };
  }

  if (!Number.isFinite(vitals.heartRate) || vitals.heartRate < 30 || vitals.heartRate > 240) {
    return {
      valid: false,
      urgencyLevel: 1,
      queueLabel: 'Invalid',
      error: 'Heart rate must be between 30 and 240 bpm.',
    };
  }

  if (!Number.isFinite(vitals.temperatureC) || vitals.temperatureC < 34 || vitals.temperatureC > 43) {
    return {
      valid: false,
      urgencyLevel: 1,
      queueLabel: 'Invalid',
      error: 'Body temperature must be between 34.0°C and 43.0°C.',
    };
  }

  if (vitals.spo2 <= 90 || vitals.chestPain || vitals.heartRate > 130) {
    return {
      valid: true,
      urgencyLevel: 5,
      queueLabel: 'Level 5 · Immediate Red Queue',
    };
  }

  if (vitals.temperatureC >= 39.5 || vitals.heartRate > 115) {
    return {
      valid: true,
      urgencyLevel: 4,
      queueLabel: 'Level 4 · Urgent Priority',
    };
  }

  if (vitals.temperatureC >= 38.2 || vitals.heartRate > 100) {
    return {
      valid: true,
      urgencyLevel: 3,
      queueLabel: 'Level 3 · Elevated Priority',
    };
  }

  return {
    valid: true,
    urgencyLevel: 2,
    queueLabel: 'Level 2 · Routine Queue',
  };
}

const ALLERGY_CROSS_MAP: Record<string, string[]> = {
  penicillin: ['amoxicillin', 'ampicillin', 'augmentin', 'penicillin'],
  sulfa: ['bactrim', 'sulfamethoxazole', 'cotrimoxazole'],
  nsaid: ['ibuprofen', 'naproxen', 'diclofenac', 'aspirin'],
};

export interface AllergyCheckResult {
  allowed: boolean;
  conflictAllergy?: string;
  warning?: string;
}

export function checkPrescriptionAllergy(
  patientAllergies: string[],
  medicationName: string,
  overrideReason?: string
): AllergyCheckResult {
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
          warning: `Allergy conflict (${allergy}) overridden by attending physician.`,
        };
      }
      return {
        allowed: false,
        conflictAllergy: allergy,
        warning: `Clinical Allergy Warning: "${medicationName}" conflicts with patient's documented "${allergy}" allergy. Enter an explicit override reason to sign.`,
      };
    }
  }

  return { allowed: true };
}
