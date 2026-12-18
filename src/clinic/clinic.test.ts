import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkPrescriptionAllergy,
  scoreTriageVitals,
  validateSlotBookingInput,
} from './clinicRules.ts';
import {
  AppointmentContext,
  BillingContext,
  InvalidTransitionError,
  NotificationDispatcherFactory,
  resolvePaymentAdapter,
} from './patterns.ts';

// TC-01, TC-02, TC-03, TC-04, TC-05: Booking Validation & BVA / EP
test('TC-01..TC-05: slot booking duration BVA, max 3 bookings, and phone EP', () => {
  // TC-01: 14 min rejected
  const tc01 = validateSlotBookingInput({
    durationMinutes: 14,
    activeBookingsCount: 0,
    patientPhone: '03001234567',
  });
  assert.equal(tc01.valid, false);
  assert.equal(tc01.statusCode, 400);

  // TC-02: 15 min lower bound accepted
  const tc02 = validateSlotBookingInput({
    durationMinutes: 15,
    activeBookingsCount: 0,
    patientPhone: '03001234567',
  });
  assert.equal(tc02.valid, true);

  // TC-03: 60 min upper bound accepted
  const tc03 = validateSlotBookingInput({
    durationMinutes: 60,
    activeBookingsCount: 2,
    patientPhone: '03001234567',
  });
  assert.equal(tc03.valid, true);

  // TC-04: 4th booking rejected when 3 active
  const tc04 = validateSlotBookingInput({
    durationMinutes: 30,
    activeBookingsCount: 3,
    patientPhone: '03001234567',
  });
  assert.equal(tc04.valid, false);
  assert.equal(tc04.statusCode, 422);

  // TC-05: invalid short phone rejected
  const tc05 = validateSlotBookingInput({
    durationMinutes: 15,
    activeBookingsCount: 0,
    patientPhone: '0300-123456',
  });
  assert.equal(tc05.valid, false);
  assert.equal(tc05.statusCode, 400);
});

// TC-06, TC-07: Strategy & Payment Adapter
test('TC-06 & TC-07: ConsultationFeeStrategy and PaymentGatewayAdapter normalize co-pays', () => {
  const insuredFee = new BillingContext({
    hasValidInsurance: true,
    urgencyLevel: 2,
  }).computeFee({ hasValidInsurance: true, urgencyLevel: 2 });

  assert.equal(insuredFee.strategyName, 'InsuranceCopayFeeStrategy');
  assert.equal(insuredFee.payablePkr, 600);

  const emergencyFee = new BillingContext({
    hasValidInsurance: false,
    urgencyLevel: 5,
  }).computeFee({ hasValidInsurance: false, urgencyLevel: 5 });

  assert.equal(emergencyFee.strategyName, 'EmergencyTriageFeeStrategy');
  assert.equal(emergencyFee.payablePkr, 0);

  const jcReceipt = resolvePaymentAdapter('JAZZCASH').charge({
    appointmentId: 'APT-101',
    patientName: 'Sana Mir',
    amountPkr: 600,
  });
  assert.equal(jcReceipt.status, 'PAID');
  assert.match(jcReceipt.externalReference, /^JC-60000-APT-101$/);
});

// TC-08, TC-09, TC-10: Triage Vitals Scoring
test('TC-08..TC-10: TriagePriorityEngine boundary values and invalid SpO2', () => {
  const tc08 = scoreTriageVitals({
    spo2: 90,
    heartRate: 118,
    temperatureC: 37.5,
    chestPain: false,
  });
  assert.equal(tc08.valid, true);
  assert.equal(tc08.urgencyLevel, 5);

  const tc09 = scoreTriageVitals({
    spo2: 91,
    heartRate: 84,
    temperatureC: 37.2,
    chestPain: false,
  });
  assert.equal(tc09.valid, true);
  assert.equal(tc09.urgencyLevel, 2);

  const tc10 = scoreTriageVitals({
    spo2: 105,
    heartRate: 80,
    temperatureC: 37.0,
    chestPain: false,
  });
  assert.equal(tc10.valid, false);
});

// TC-13, TC-14, TC-15: State Machine Transitions
test('TC-13..TC-15: AppointmentLifecycleState enforces valid transitions and blocks Cancelled check-in', () => {
  const ctx = new AppointmentContext('REQUESTED');
  ctx.confirm();
  ctx.checkIn();
  ctx.startConsult();
  ctx.complete();
  assert.equal(ctx.getStatus(), 'COMPLETED');

  const cancelCtx = new AppointmentContext('CONFIRMED');
  cancelCtx.cancel();
  assert.equal(cancelCtx.getStatus(), 'CANCELLED');
  assert.equal(cancelCtx.slotLockReleased, true);

  assert.throws(() => cancelCtx.checkIn(), (err: unknown) => {
    assert.ok(err instanceof InvalidTransitionError);
    assert.equal(err.statusCode, 409);
    assert.match(err.message, /Cannot check in a cancelled visit/i);
    return true;
  });
});

// TC-16 & Factory Method
test('TC-16 & Factory Method: Allergy guard blocks Penicillin cross-reactivity and factory creates SMS notifier', () => {
  const blocked = checkPrescriptionAllergy(['Penicillin'], 'Amoxicillin 500mg');
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.conflictAllergy, 'Penicillin');

  const overridden = checkPrescriptionAllergy(
    ['Penicillin'],
    'Amoxicillin 500mg',
    'Desensitized under supervision'
  );
  assert.equal(overridden.allowed, true);

  const notifier = NotificationDispatcherFactory.createNotifier('SMS');
  const receipt = notifier.send({
    appointmentId: 'APT-101',
    recipientName: 'Sana Mir',
    recipientContact: '03001234567',
    message: 'Confirmed for 10:00 AM',
  });
  assert.equal(receipt.channel, 'SMS');
  assert.equal(receipt.provider, 'Twilio SMS Adapter');
});
