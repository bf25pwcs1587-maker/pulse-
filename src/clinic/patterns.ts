import { CLINIC_RULES } from './clinicRules.ts';
import type { AppointmentStatus } from './clinicRules.ts';

// 1. CREATIONAL: Factory Method — NotificationDispatcherFactory
export type NotificationChannel = 'SMS' | 'EMAIL' | 'IN_APP';

export interface NotificationPayload {
  appointmentId: string;
  recipientName: string;
  recipientContact: string;
  message: string;
}

export interface DispatchReceipt {
  id: string;
  appointmentId?: string;
  channel: NotificationChannel;
  provider: string;
  recipient: string;
  message: string;
  sentAt: string;
}

export interface Notifier {
  readonly channel: NotificationChannel;
  send(payload: NotificationPayload): DispatchReceipt;
}

export class SmsReminderNotifier implements Notifier {
  readonly channel: NotificationChannel = 'SMS';
  send(payload: NotificationPayload): DispatchReceipt {
    return {
      id: `NTF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      appointmentId: payload.appointmentId,
      channel: this.channel,
      provider: 'Twilio SMS Adapter',
      recipient: payload.recipientContact,
      message: payload.message,
      sentAt: new Date().toISOString(),
    };
  }
}

export class EmailReminderNotifier implements Notifier {
  readonly channel: NotificationChannel = 'EMAIL';
  send(payload: NotificationPayload): DispatchReceipt {
    return {
      id: `NTF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      appointmentId: payload.appointmentId,
      channel: this.channel,
      provider: 'Nodemailer SMTP Adapter',
      recipient: payload.recipientContact,
      message: payload.message,
      sentAt: new Date().toISOString(),
    };
  }
}

export class InAppPushNotifier implements Notifier {
  readonly channel: NotificationChannel = 'IN_APP';
  send(payload: NotificationPayload): DispatchReceipt {
    return {
      id: `NTF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      appointmentId: payload.appointmentId,
      channel: this.channel,
      provider: 'PulseCare OPD Portal Feed',
      recipient: payload.recipientName,
      message: payload.message,
      sentAt: new Date().toISOString(),
    };
  }
}

export class NotificationDispatcherFactory {
  static createNotifier(channel: NotificationChannel): Notifier {
    switch (channel) {
      case 'SMS':
        return new SmsReminderNotifier();
      case 'EMAIL':
        return new EmailReminderNotifier();
      case 'IN_APP':
        return new InAppPushNotifier();
    }
  }
}

// 2. STRUCTURAL: Adapter — PaymentGatewayAdapter
export type PaymentMethod = 'JAZZCASH' | 'STRIPE' | 'CASH';

export interface PaymentIntent {
  appointmentId: string;
  patientName: string;
  amountPkr: number;
}

export interface PaymentReceipt {
  receiptId: string;
  appointmentId: string;
  gateway: string;
  amountPkr: number;
  externalReference: string;
  status: 'PAID' | 'WAIVED';
  settledAt: string;
}

export interface PaymentProcessor {
  charge(intent: PaymentIntent): PaymentReceipt;
}

export class JazzCashAdapter implements PaymentProcessor {
  charge(intent: PaymentIntent): PaymentReceipt {
    const ppAmountPaisa = String(intent.amountPkr * 100);
    const txnRef = `JC-${ppAmountPaisa}-${intent.appointmentId}`;
    return {
      receiptId: `RCP-${Date.now().toString().slice(-6)}`,
      appointmentId: intent.appointmentId,
      gateway: 'JazzCash Mobile Wallet Adapter',
      amountPkr: intent.amountPkr,
      externalReference: txnRef,
      status: intent.amountPkr === 0 ? 'WAIVED' : 'PAID',
      settledAt: new Date().toISOString(),
    };
  }
}

export class StripeSandboxAdapter implements PaymentProcessor {
  charge(intent: PaymentIntent): PaymentReceipt {
    const piRef = `pi_sandbox_${intent.appointmentId.toLowerCase()}`;
    return {
      receiptId: `RCP-${Date.now().toString().slice(-6)}`,
      appointmentId: intent.appointmentId,
      gateway: 'Stripe Sandbox Card Adapter',
      amountPkr: intent.amountPkr,
      externalReference: piRef,
      status: intent.amountPkr === 0 ? 'WAIVED' : 'PAID',
      settledAt: new Date().toISOString(),
    };
  }
}

export class CashDeskAdapter implements PaymentProcessor {
  charge(intent: PaymentIntent): PaymentReceipt {
    return {
      receiptId: `RCP-${Date.now().toString().slice(-6)}`,
      appointmentId: intent.appointmentId,
      gateway: 'Clinic Reception Cash Desk',
      amountPkr: intent.amountPkr,
      externalReference: `CASH-${intent.appointmentId}`,
      status: intent.amountPkr === 0 ? 'WAIVED' : 'PAID',
      settledAt: new Date().toISOString(),
    };
  }
}

export function resolvePaymentAdapter(method: PaymentMethod): PaymentProcessor {
  if (method === 'JAZZCASH') return new JazzCashAdapter();
  if (method === 'STRIPE') return new StripeSandboxAdapter();
  return new CashDeskAdapter();
}

// 3. BEHAVIORAL: Strategy — ConsultationFeeStrategy
export interface FeeCalculationContext {
  baseFeePkr?: number;
  hasValidInsurance: boolean;
  urgencyLevel: number;
}

export interface FeeBreakdown {
  strategyName: string;
  baseFeePkr: number;
  discountPkr: number;
  payablePkr: number;
  reason: string;
}

export interface ConsultationFeeStrategy {
  calculateFee(ctx: FeeCalculationContext): FeeBreakdown;
}

export class StandardVisitFeeStrategy implements ConsultationFeeStrategy {
  calculateFee(ctx: FeeCalculationContext): FeeBreakdown {
    const base = ctx.baseFeePkr ?? CLINIC_RULES.STANDARD_FEE_PKR;
    return {
      strategyName: 'StandardVisitFeeStrategy',
      baseFeePkr: base,
      discountPkr: 0,
      payablePkr: base,
      reason: 'Standard outpatient specialist consultation fee',
    };
  }
}

export class InsuranceCopayFeeStrategy implements ConsultationFeeStrategy {
  calculateFee(ctx: FeeCalculationContext): FeeBreakdown {
    const base = ctx.baseFeePkr ?? CLINIC_RULES.STANDARD_FEE_PKR;
    const discount = Math.round(base * CLINIC_RULES.INSURANCE_COVERAGE_PCT);
    return {
      strategyName: 'InsuranceCopayFeeStrategy',
      baseFeePkr: base,
      discountPkr: discount,
      payablePkr: base - discount,
      reason: '70% verified insurance co-pay coverage applied',
    };
  }
}

export class EmergencyTriageFeeStrategy implements ConsultationFeeStrategy {
  calculateFee(ctx: FeeCalculationContext): FeeBreakdown {
    const base = ctx.baseFeePkr ?? CLINIC_RULES.STANDARD_FEE_PKR;
    return {
      strategyName: 'EmergencyTriageFeeStrategy',
      baseFeePkr: base,
      discountPkr: base,
      payablePkr: 0,
      reason: 'Level-5 emergency triage: upfront co-pay waived to prevent treatment delay',
    };
  }
}

export class BillingContext {
  private strategy: ConsultationFeeStrategy;

  constructor(ctx: FeeCalculationContext) {
    if (ctx.urgencyLevel >= 5) {
      this.strategy = new EmergencyTriageFeeStrategy();
    } else if (ctx.hasValidInsurance) {
      this.strategy = new InsuranceCopayFeeStrategy();
    } else {
      this.strategy = new StandardVisitFeeStrategy();
    }
  }

  computeFee(ctx: FeeCalculationContext): FeeBreakdown {
    return this.strategy.calculateFee(ctx);
  }
}

// 4. BEHAVIORAL: State — AppointmentLifecycleState
export class InvalidTransitionError extends Error {
  readonly statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = 'InvalidTransitionError';
  }
}

export interface AppointmentState {
  readonly code: AppointmentStatus;
  confirm(ctx: AppointmentContext): void;
  checkIn(ctx: AppointmentContext): void;
  startConsult(ctx: AppointmentContext): void;
  complete(ctx: AppointmentContext): void;
  cancel(ctx: AppointmentContext): void;
  markNoShow(ctx: AppointmentContext): void;
}

export class AppointmentContext {
  private state: AppointmentState;
  public slotLockReleased = false;

  constructor(initialStatus: AppointmentStatus = 'REQUESTED') {
    this.state = AppointmentContext.fromStatus(initialStatus);
  }

  static fromStatus(status: AppointmentStatus): AppointmentState {
    switch (status) {
      case 'REQUESTED':
        return new RequestedState();
      case 'CONFIRMED':
        return new ConfirmedState();
      case 'CHECKED_IN':
        return new CheckedInState();
      case 'IN_CONSULTATION':
        return new InConsultationState();
      case 'COMPLETED':
        return new CompletedState();
      case 'CANCELLED':
        return new CancelledState();
      case 'NO_SHOW':
        return new NoShowState();
    }
  }

  setState(next: AppointmentState) {
    this.state = next;
  }

  getStatus(): AppointmentStatus {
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
}

abstract class BaseAppointmentState implements AppointmentState {
  abstract readonly code: AppointmentStatus;
  confirm(_ctx: AppointmentContext): void {
    throw new InvalidTransitionError(`Cannot confirm an appointment in ${this.code} state.`);
  }
  checkIn(_ctx: AppointmentContext): void {
    throw new InvalidTransitionError(`Cannot check in an appointment in ${this.code} state.`);
  }
  startConsult(_ctx: AppointmentContext): void {
    throw new InvalidTransitionError(`Cannot start consultation from ${this.code} state.`);
  }
  complete(_ctx: AppointmentContext): void {
    throw new InvalidTransitionError(`Cannot complete an appointment in ${this.code} state.`);
  }
  cancel(_ctx: AppointmentContext): void {
    throw new InvalidTransitionError(`Cannot cancel an appointment in ${this.code} state.`);
  }
  markNoShow(_ctx: AppointmentContext): void {
    throw new InvalidTransitionError(`Cannot mark No-Show from ${this.code} state.`);
  }
}

class RequestedState extends BaseAppointmentState {
  readonly code: AppointmentStatus = 'REQUESTED';
  confirm(ctx: AppointmentContext) {
    ctx.setState(new ConfirmedState());
  }
  cancel(ctx: AppointmentContext) {
    ctx.slotLockReleased = true;
    ctx.setState(new CancelledState());
  }
}

class ConfirmedState extends BaseAppointmentState {
  readonly code: AppointmentStatus = 'CONFIRMED';
  checkIn(ctx: AppointmentContext) {
    ctx.setState(new CheckedInState());
  }
  cancel(ctx: AppointmentContext) {
    ctx.slotLockReleased = true;
    ctx.setState(new CancelledState());
  }
  markNoShow(ctx: AppointmentContext) {
    ctx.slotLockReleased = true;
    ctx.setState(new NoShowState());
  }
}

class CheckedInState extends BaseAppointmentState {
  readonly code: AppointmentStatus = 'CHECKED_IN';
  startConsult(ctx: AppointmentContext) {
    ctx.setState(new InConsultationState());
  }
  complete(ctx: AppointmentContext) {
    ctx.setState(new CompletedState());
  }
}

class InConsultationState extends BaseAppointmentState {
  readonly code: AppointmentStatus = 'IN_CONSULTATION';
  complete(ctx: AppointmentContext) {
    ctx.setState(new CompletedState());
  }
}

class CompletedState extends BaseAppointmentState {
  readonly code: AppointmentStatus = 'COMPLETED';
}

class CancelledState extends BaseAppointmentState {
  readonly code: AppointmentStatus = 'CANCELLED';
  checkIn(): void {
    throw new InvalidTransitionError('Cannot check in a cancelled visit.');
  }
}

class NoShowState extends BaseAppointmentState {
  readonly code: AppointmentStatus = 'NO_SHOW';
}
