import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Download,
  FileText,
  HeartPulse,
  Lock,
  LogOut,
  Pencil,
  Printer,
  RotateCcw,
  Search,
  ShieldAlert,
  Stethoscope,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import {
  AppointmentStatus,
  CLINIC_RULES,
  UserRole,
  scoreTriageVitals,
} from '../../clinic/clinicRules';
import {
  DispatchReceipt,
  NotificationChannel,
  PaymentMethod,
  PaymentReceipt,
} from '../../clinic/patterns';
import {
  AppointmentRecord,
  DoctorRecord,
  PatientRecord,
  PrescriptionRecord,
  SecurityAuditLog,
} from '../../clinic/seedData';

interface ClinicSnapshot {
  doctors: DoctorRecord[];
  patients: PatientRecord[];
  appointments: AppointmentRecord[];
  receipts: PaymentReceipt[];
  notifications: DispatchReceipt[];
  prescriptions: PrescriptionRecord[];
  auditLogs: SecurityAuditLog[];
  settledRevenuePkr?: number;
  adminConfigured?: boolean;
}

interface AuthSessionUser {
  email: string;
  name: string;
  role: UserRole;
  patientId?: string;
}

interface AuthSession {
  token: string;
  user: AuthSessionUser;
}

interface ClinicSyncAppProps {
  projectName?: string;
  onOpenProfileModal?: () => void;
}

type FeedTab = 'prescriptions' | 'billing' | 'audit';
type AuthPanelTab = 'login' | 'register' | 'admin';
type QueueFilter = 'ALL' | 'ACTIVE' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED';

export function ClinicSyncApp({
  projectName = 'PulseCare OPD',
  onOpenProfileModal,
}: ClinicSyncAppProps) {
  const [snapshot, setSnapshot] = useState<ClinicSnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');
  // Security rule: keep signed session token strictly in React memory (never localStorage/sessionStorage)
  const [session, setSession] = useState<AuthSession | null>(null);

  const [banner, setBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [feedTab, setFeedTab] = useState<FeedTab>('prescriptions');
  const [authOpen, setAuthOpen] = useState<boolean>(false);
  const [authTab, setAuthTab] = useState<AuthPanelTab>('login');
  const [authBusy, setAuthBusy] = useState<boolean>(false);

  // Queue filters
  const [queueSearch, setQueueSearch] = useState<string>('');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('ALL');

  // Printable prescription slip modal
  const [activeRxSlip, setActiveRxSlip] = useState<PrescriptionRecord | null>(null);

  // Booking form state
  const [patientId, setPatientId] = useState<string>('P-101');
  const [doctorId, setDoctorId] = useState<string>('D-01');
  const [slotTime, setSlotTime] = useState<string>('10:00 AM');
  const [durationMinutes, setDurationMinutes] = useState<string>('15');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('JAZZCASH');
  const [channel, setChannel] = useState<NotificationChannel>('SMS');
  const [bookingNotes, setBookingNotes] = useState<string>('');

  // Triage form state
  const [triageApptId, setTriageApptId] = useState<string>('APT-1002');
  const [spo2, setSpo2] = useState<string>('96');
  const [heartRate, setHeartRate] = useState<string>('88');
  const [temperatureC, setTemperatureC] = useState<string>('37.2');
  const [chestPain, setChestPain] = useState<boolean>(false);

  // Prescription form state
  const [rxApptId, setRxApptId] = useState<string>('APT-1001');
  const [medicationName, setMedicationName] = useState<string>('');
  const [dosage, setDosage] = useState<string>('500mg BD × 5 days');
  const [instructions, setInstructions] = useState<string>('Take after meals with water.');
  const [overrideReason, setOverrideReason] = useState<string>('');
  const [needsOverride, setNeedsOverride] = useState<boolean>(false);

  // Sign-in form state
  const [loginEmail, setLoginEmail] = useState<string>('patient@clinicsync.pk');
  const [loginPassword, setLoginPassword] = useState<string>('');
  const [authStatus, setAuthStatus] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );

  // Registration form state
  const [regName, setRegName] = useState<string>('');
  const [regEmail, setRegEmail] = useState<string>('');
  const [regPassword, setRegPassword] = useState<string>('');
  const [regPhone, setRegPhone] = useState<string>('03005551234');
  const [regAge, setRegAge] = useState<string>('29');
  const [regAllergies, setRegAllergies] = useState<string>('');
  const [regInsured, setRegInsured] = useState<boolean>(true);

  // Admin passcode form state
  const [adminPasscode, setAdminPasscode] = useState<string>('');

  const fetchState = useCallback(
    async (tokenOverride?: string | null) => {
      try {
        const token = tokenOverride !== undefined ? tokenOverride : session?.token;
        const headers: Record<string, string> = {};
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
        const res = await fetch('/api/clinic/state', { headers });
        const contentType = res.headers.get('content-type') ?? '';
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error(
            `Failed to load ${projectName} clinic data (HTTP ${res.status}). Ensure API routes (/api/clinic/state) are active.`
          );
        }
        const data = (await res.json()) as ClinicSnapshot;
        setSnapshot(data);
        setLoadError('');
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Network error loading clinic state.');
      } finally {
        setLoading(false);
      }
    },
    [session?.token, projectName]
  );

  useEffect(() => {
    void fetchState(session?.token ?? null);
  }, [fetchState, session?.token]);

  useEffect(() => {
    if (session?.user.role === 'PATIENT' && session.user.patientId) {
      setPatientId(session.user.patientId);
    }
  }, [session]);

  const activeRole: UserRole | null = session?.user.role ?? null;

  const selectedDoctor = snapshot?.doctors.find((d) => d.id === doctorId) ?? snapshot?.doctors[0];
  const selectedPatient = snapshot?.patients.find((p) => p.id === patientId);

  const doctorTakenSlots = useMemo(() => {
    const map = new Map<string, string>();
    for (const appt of snapshot?.appointments ?? []) {
      if (
        appt.doctorId === doctorId &&
        appt.status !== 'CANCELLED' &&
        appt.status !== 'NO_SHOW'
      ) {
        map.set(appt.slotTime, appt.patientName);
      }
    }
    return map;
  }, [snapshot?.appointments, doctorId]);

  const liveFeePreview = useMemo(() => {
    const base = selectedDoctor?.feePkr ?? CLINIC_RULES.STANDARD_FEE_PKR;
    if (selectedPatient?.hasValidInsurance) {
      const payable = Math.round(base * (1 - CLINIC_RULES.INSURANCE_COVERAGE_PCT));
      return {
        strategy: 'InsuranceCopayFeeStrategy (70% Covered)',
        payable,
      };
    }
    return {
      strategy: 'StandardVisitFeeStrategy',
      payable: base,
    };
  }, [selectedDoctor, selectedPatient]);

  const liveTriagePreview = useMemo(() => {
    return scoreTriageVitals({
      spo2: Number(spo2),
      heartRate: Number(heartRate),
      temperatureC: Number(temperatureC),
      chestPain,
    });
  }, [spo2, heartRate, temperatureC, chestPain]);

  const filteredAppointments = useMemo(() => {
    const all = snapshot?.appointments ?? [];
    const q = queueSearch.trim().toLowerCase();
    return all.filter((appt) => {
      if (queueFilter === 'ACTIVE') {
        if (
          appt.status !== 'REQUESTED' &&
          appt.status !== 'CONFIRMED' &&
          appt.status !== 'CHECKED_IN' &&
          appt.status !== 'IN_CONSULTATION'
        ) {
          return false;
        }
      } else if (queueFilter === 'CHECKED_IN') {
        if (appt.status !== 'CHECKED_IN' && appt.status !== 'IN_CONSULTATION') return false;
      } else if (queueFilter === 'COMPLETED') {
        if (appt.status !== 'COMPLETED') return false;
      } else if (queueFilter === 'CANCELLED') {
        if (appt.status !== 'CANCELLED' && appt.status !== 'NO_SHOW') return false;
      }

      if (!q) return true;
      return (
        appt.id.toLowerCase().includes(q) ||
        appt.patientName.toLowerCase().includes(q) ||
        appt.doctorName.toLowerCase().includes(q) ||
        appt.department.toLowerCase().includes(q)
      );
    });
  }, [snapshot?.appointments, queueSearch, queueFilter]);

  const signInWithCredentials = async (email: string, password: string) => {
    setAuthBusy(true);
    setAuthStatus(null);
    setBanner(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthStatus({ kind: 'error', text: data.error ?? 'Sign-in rejected.' });
        setBanner({ kind: 'error', text: data.error ?? 'Sign-in rejected.' });
        void fetchState(session?.token ?? null);
        return;
      }
      const nextSession: AuthSession = { token: data.token, user: data.user };
      setSession(nextSession);
      setLoginPassword('');
      setAuthStatus({
        kind: 'success',
        text: `Signed in as ${data.user.name} (${data.user.role}).`,
      });
      setBanner({
        kind: 'success',
        text: `Authenticated as ${data.user.name} (${data.user.role}). Signed session active.`,
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLoginForm = async (e: FormEvent) => {
    e.preventDefault();
    await signInWithCredentials(loginEmail, loginPassword);
  };

  const handleRegisterForm = async (e: FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthStatus(null);
    setBanner(null);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName,
          email: regEmail,
          password: regPassword,
          phone: regPhone,
          age: Number(regAge),
          hasValidInsurance: regInsured,
          allergies: regAllergies,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthStatus({ kind: 'error', text: data.error ?? 'Registration failed.' });
        return;
      }
      const nextSession: AuthSession = { token: data.token, user: data.user };
      setSession(nextSession);
      if (data.snapshot) setSnapshot(data.snapshot);
      setRegName('');
      setRegEmail('');
      setRegPassword('');
      setRegAllergies('');
      setAuthOpen(false);
      setBanner({
        kind: 'success',
        text: `Welcome ${data.user.name} (${data.user.patientId}) — account created and signed in.`,
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminAuthForm = async (e: FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthStatus(null);
    setBanner(null);
    try {
      const res = await fetch('/api/auth/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: adminPasscode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthStatus({ kind: 'error', text: data.error ?? 'Admin authentication failed.' });
        void fetchState(session?.token ?? null);
        return;
      }
      const nextSession: AuthSession = { token: data.token, user: data.user };
      setSession(nextSession);
      setAdminPasscode('');
      setAuthOpen(false);
      setBanner({
        kind: 'success',
        text: 'Authenticated as Clinic Admin. Reporting & schedule reset unlocked.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = () => {
    if (session?.token) {
      void fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.token}` },
      }).catch(() => undefined);
    }
    setSession(null);
    setActiveRxSlip(null);
    setAuthStatus(null);
    setBanner({ kind: 'success', text: 'Signed out cleanly. Session token revoked & cleared.' });
  };

  const requireSessionHeader = (): Record<string, string> | null => {
    if (!session) {
      setAuthOpen(true);
      setAuthTab('login');
      setBanner({
        kind: 'error',
        text: 'Sign in using a Demo Role button or your credentials before submitting clinical actions.',
      });
      return null;
    }
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.token}`,
    };
  };

  const handleBookAppointment = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const headers = requireSessionHeader();
    if (!headers) return;

    const res = await fetch('/api/appointments', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        patientId,
        doctorId,
        slotTime,
        durationMinutes: Number(durationMinutes),
        paymentMethod,
        channel,
        notes: bookingNotes,
      }),
    });
    const data = await res.json();
    if (data.snapshot) setSnapshot(data.snapshot);
    if (!res.ok) {
      setBanner({ kind: 'error', text: data.error ?? 'Booking failed.' });
      return;
    }
    setBookingNotes('');
    setBanner({
      kind: 'success',
      text: `Confirmed ${data.appointment.id} (${data.feeBreakdown.strategyName}: PKR ${data.appointment.feePkr}) · Receipt ${data.receipt.receiptId} · ${data.dispatch.provider}.`,
    });
  };

  const handleTransition = async (
    appointmentId: string,
    action: 'confirm' | 'checkIn' | 'startConsult' | 'complete' | 'cancel'
  ) => {
    setBanner(null);
    const headers = requireSessionHeader();
    if (!headers) return;

    const res = await fetch(`/api/appointments/${appointmentId}/transition`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (data.snapshot) setSnapshot(data.snapshot);
    if (!res.ok) {
      setBanner({ kind: 'error', text: data.error ?? 'Transition rejected.' });
      return;
    }
    setBanner({
      kind: 'success',
      text: `${appointmentId} transitioned to ${data.appointment.status}.`,
    });
  };

  const handleSubmitTriage = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const headers = requireSessionHeader();
    if (!headers) return;

    const res = await fetch('/api/triage', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        appointmentId: triageApptId,
        spo2: Number(spo2),
        heartRate: Number(heartRate),
        temperatureC: Number(temperatureC),
        chestPain,
      }),
    });
    const data = await res.json();
    if (data.snapshot) setSnapshot(data.snapshot);
    if (!res.ok) {
      setBanner({ kind: 'error', text: data.error ?? 'Triage submission rejected.' });
      return;
    }
    setBanner({
      kind: 'success',
      text: `${data.appointment.id} scored ${data.triage.queueLabel} — queue reordered${
        data.triage.urgencyLevel === 5 ? ' & emergency co-pay waived (PKR 0).' : '.'
      }`,
    });
  };

  const handleIssuePrescription = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const headers = requireSessionHeader();
    if (!headers) return;

    const idempotencyKey = `rx-${rxApptId}-${medicationName.trim().toLowerCase()}-${dosage.trim().toLowerCase()}`;
    const res = await fetch('/api/prescriptions', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        appointmentId: rxApptId,
        medicationName,
        dosage,
        instructions,
        overrideReason: needsOverride ? overrideReason : undefined,
        idempotencyKey,
      }),
    });
    const data = await res.json();
    if (data.snapshot) setSnapshot(data.snapshot);
    if (!res.ok) {
      if (data.allergyConflict) {
        setNeedsOverride(true);
      }
      setBanner({ kind: 'error', text: data.error ?? 'Prescription rejected.' });
      return;
    }
    setMedicationName('');
    setOverrideReason('');
    setNeedsOverride(false);
    setBanner({
      kind: 'success',
      text: data.deduplicated
        ? `Duplicate submission blocked by idempotency key — existing ${data.prescription.id} returned.`
        : `Signed ${data.prescription.id} (${data.prescription.medicationName}) for ${data.prescription.patientName}.`,
    });
  };

  const handleInspectPrescription = async (rxId: string) => {
    setBanner(null);
    if (!session) {
      setAuthOpen(true);
      setAuthTab('login');
      setBanner({ kind: 'error', text: 'Sign in to inspect digital prescriptions.' });
      return;
    }
    const res = await fetch(`/api/prescriptions/${rxId}`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    const data = await res.json();
    if (data.snapshot) setSnapshot(data.snapshot);
    if (!res.ok) {
      setBanner({ kind: 'error', text: data.error ?? 'Prescription access denied.' });
      return;
    }
    setActiveRxSlip(data.prescription as PrescriptionRecord);
  };

  const handleDownloadCsv = async () => {
    setBanner(null);
    if (!session) {
      setAuthOpen(true);
      setBanner({ kind: 'error', text: 'Sign in as staff or Admin to export CSV reports.' });
      return;
    }
    const res = await fetch('/api/reports/daily-csv', {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Export rejected.' }));
      setBanner({ kind: 'error', text: err.error ?? 'Export rejected.' });
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pulsecare-daily-queue.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setBanner({ kind: 'success', text: 'Downloaded sanitized daily clinic queue CSV.' });
  };

  const handleResetDemo = async () => {
    setBanner(null);
    setNeedsOverride(false);
    const headers = requireSessionHeader();
    if (!headers) return;

    const res = await fetch('/api/clinic/reset', { method: 'POST', headers });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ kind: 'error', text: data.error ?? 'Reset denied.' });
      return;
    }
    setSnapshot(data as ClinicSnapshot);
    setBanner({ kind: 'success', text: `${projectName} schedule restored to clean initial seed.` });
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#CBD5E1] p-10 text-sm text-[#475569]">
        Loading {projectName} Outpatient Portal...
      </div>
    );
  }

  if (loadError || !snapshot) {
    return (
      <div className="bg-white border border-[#DC2626] p-8 text-sm text-[#B91C1C]">
        {loadError || `Unable to load ${projectName} portal.`}
      </div>
    );
  }

  const activeQueueCount = snapshot.appointments.filter(
    (a) => a.status === 'CONFIRMED' || a.status === 'CHECKED_IN' || a.status === 'IN_CONSULTATION'
  ).length;
  const emergencyCount = snapshot.appointments.filter(
    (a) => a.urgencyLevel >= 5 && a.status !== 'CANCELLED' && a.status !== 'COMPLETED'
  ).length;
  const settledPkr =
    snapshot.settledRevenuePkr ?? snapshot.receipts.reduce((sum, r) => sum + r.amountPkr, 0);

  const rxTargetAppt = snapshot.appointments.find((a) => a.id === rxApptId);
  const rxTargetPatient = snapshot.patients.find((p) => p.id === rxTargetAppt?.patientId);

  const formatStatusLabel = (status: AppointmentStatus) => {
    switch (status) {
      case 'CHECKED_IN':
        return 'Checked In';
      case 'IN_CONSULTATION':
        return 'In Consultation';
      case 'NO_SHOW':
        return 'No Show';
      default:
        return status.charAt(0) + status.slice(1).toLowerCase();
    }
  };

  const statusBadgeClass = (status: AppointmentStatus) => {
    switch (status) {
      case 'CHECKED_IN':
        return 'bg-[#CCFBF1] text-[#0F766E] border border-[#99F6E4]';
      case 'IN_CONSULTATION':
        return 'bg-[#EDE9FE] text-[#6D28D9] border border-[#DDD6FE]';
      case 'CONFIRMED':
        return 'bg-[#DBEAFE] text-[#1D4ED8] border border-[#BFDBFE]';
      case 'COMPLETED':
        return 'bg-[#D1FAE5] text-[#065F46] border border-[#A7F3D0]';
      case 'CANCELLED':
      case 'NO_SHOW':
        return 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA]';
      default:
        return 'bg-[#F1F5F9] text-[#334155] border border-[#CBD5E1]';
    }
  };

  return (
    <div className="space-y-6">
      {/* Vibrant Gradient Hero & Authenticated Role Controls */}
      <section className="bg-white border border-[#CBD5E1] overflow-hidden">
        <div className="bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#0F766E] px-6 py-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-[#99F6E4]">
                Outpatient Clinic Portal · Signed Bearer Session RBAC &amp; Disk Persistence
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-1">
                <h1 className="text-2xl sm:text-3xl font-semibold text-white">
                  {projectName} Operations Desk
                </h1>
                {onOpenProfileModal && (
                  <button
                    type="button"
                    onClick={onOpenProfileModal}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white/15 hover:bg-white/25 text-white border border-white/25 transition-colors"
                  >
                    <Pencil className="w-3 h-3" aria-hidden="true" />
                    Edit Clinic Name
                  </button>
                )}
              </div>
              <p className="text-xs text-[#E2E8F0] mt-1.5">
                {session ? (
                  <span className="inline-flex items-center gap-1.5 text-[#A7F3D0] font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Signed in: {session.user.name} ({session.user.role}
                    {session.user.patientId ? ` · ${session.user.patientId}` : ''})
                  </span>
                ) : (
                  <span>
                    Guest view (clinical records protected) — pick a colorful role sign-in or
                    register below.
                  </span>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Quick Authenticated Role Sign-In"
                className="flex flex-wrap items-center bg-white/10 border border-white/20 p-1 gap-1"
              >
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => signInWithCredentials('patient@clinicsync.pk', 'ClinicUser123!')}
                  className={`px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    activeRole === 'PATIENT'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-white/90 hover:bg-white/15'
                  }`}
                >
                  Sign In: Patient
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => signInWithCredentials('nurse@clinicsync.pk', 'NurseTriage123!')}
                  className={`px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    activeRole === 'NURSE'
                      ? 'bg-[#0D9488] text-white'
                      : 'text-white/90 hover:bg-white/15'
                  }`}
                >
                  Sign In: Nurse
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => signInWithCredentials('doctor@clinicsync.pk', 'DoctorRx123!')}
                  className={`px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    activeRole === 'DOCTOR'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-white/90 hover:bg-white/15'
                  }`}
                >
                  Sign In: Doctor
                </button>
              </div>

              <button
                type="button"
                onClick={() => setAuthOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border whitespace-nowrap transition-colors ${
                  authOpen
                    ? 'border-[#FCD34D] bg-[#F59E0B] text-[#0F172A]'
                    : 'border-white/30 bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                Account &amp; Security
              </button>

              {session && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-white/30 bg-white/10 text-white hover:bg-[#DC2626] hover:border-[#DC2626] whitespace-nowrap transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  Sign Out
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Color-Coded 4-KPI Summary Strip (Tabular Numerals) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 p-5 bg-[#F8FAFC]">
          <div className="bg-[#EFF6FF] border border-[#BFDBFE] border-t-4 border-t-[#2563EB] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#1E40AF]">
                Active OPD Queue
              </p>
              <Activity className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            </div>
            <p className="text-2xl font-semibold text-[#1D4ED8] font-mono tabular-nums mt-1">
              {activeQueueCount}
            </p>
          </div>

          <div className="bg-[#FEF2F2] border border-[#FECACA] border-t-4 border-t-[#DC2626] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#991B1B]">
                Emergency Level 5
              </p>
              <HeartPulse className="w-4 h-4 text-[#DC2626]" aria-hidden="true" />
            </div>
            <p className="text-2xl font-semibold text-[#DC2626] font-mono tabular-nums mt-1">
              {emergencyCount}
            </p>
          </div>

          <div className="bg-[#F5F3FF] border border-[#DDD6FE] border-t-4 border-t-[#7C3AED] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#5B21B6]">
                Digital Prescriptions
              </p>
              <Stethoscope className="w-4 h-4 text-[#7C3AED]" aria-hidden="true" />
            </div>
            <p className="text-2xl font-semibold text-[#6D28D9] font-mono tabular-nums mt-1">
              {snapshot.prescriptions.length}
            </p>
          </div>

          <div className="bg-[#ECFDF5] border border-[#A7F3D0] border-t-4 border-t-[#059669] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#065F46]">
                Settled Co-Pay Revenue
              </p>
              <Wallet className="w-4 h-4 text-[#059669]" aria-hidden="true" />
            </div>
            <p className="text-2xl font-semibold text-[#047857] font-mono tabular-nums mt-1">
              PKR {settledPkr.toLocaleString()}
            </p>
          </div>
        </div>
      </section>

      {/* Live Action Feedback Banner */}
      {banner && (
        <div
          role="status"
          className={`border p-4 text-sm flex items-center justify-between gap-4 ${
            banner.kind === 'error'
              ? 'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]'
              : 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
          }`}
        >
          <span className="font-medium">{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-mono underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Account, Registration, 3-Strike Lockout & Admin Claim Panel */}
      {authOpen && (
        <section className="bg-white border border-[#CBD5E1] border-t-4 border-t-[#F59E0B] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-[#D97706] font-semibold">
                Identity &amp; Access Security Center
              </p>
              <h2 className="text-lg font-semibold text-[#0F172A]">
                Account Sign-In, Patient Registration &amp; Admin Access
              </h2>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('login');
                  setAuthStatus(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium ${
                  authTab === 'login'
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#F8FAFC] border border-[#CBD5E1] text-[#334155]'
                }`}
              >
                Sign In / Lockout Test
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('register');
                  setAuthStatus(null);
                }}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium ${
                  authTab === 'register'
                    ? 'bg-[#0D9488] text-white'
                    : 'bg-[#F8FAFC] border border-[#CBD5E1] text-[#334155]'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                Register Patient
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('admin');
                  setAuthStatus(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium ${
                  authTab === 'admin'
                    ? 'bg-[#D97706] text-white'
                    : 'bg-[#F8FAFC] border border-[#CBD5E1] text-[#334155]'
                }`}
              >
                Admin Passcode
              </button>
            </div>
          </div>

          {authTab === 'login' && (
            <div className="space-y-3">
              <p className="font-mono text-xs text-[#475569] bg-[#EFF6FF] border border-[#BFDBFE] p-2.5">
                Seeded demo credentials: patient@clinicsync.pk / ClinicUser123! ·
                nurse@clinicsync.pk / NurseTriage123! · doctor@clinicsync.pk / DoctorRx123!
              </p>
              <form
                onSubmit={handleLoginForm}
                className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
              >
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-[#334155] mb-1"
                  >
                    Account Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-medium text-[#334155] mb-1"
                  >
                    Password (3 wrong attempts = 15-min lock)
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="px-4 py-2 text-sm font-medium bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                >
                  Sign In
                </button>
              </form>
            </div>
          )}

          {authTab === 'register' && (
            <form onSubmit={handleRegisterForm} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-medium text-[#334155] mb-1">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="e.g. Ayesha Tariq"
                  className="w-full border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                />
              </div>
              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-xs font-medium text-[#334155] mb-1"
                >
                  Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="ayesha@example.pk"
                  className="w-full border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                />
              </div>
              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-xs font-medium text-[#334155] mb-1"
                >
                  Password (min 8 chars)
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={8}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="w-full border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                />
              </div>
              <div>
                <label
                  htmlFor="reg-phone"
                  className="block text-xs font-medium text-[#334155] mb-1"
                >
                  Mobile (03XXXXXXXXX)
                </label>
                <input
                  id="reg-phone"
                  type="text"
                  required
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  className="w-full border border-[#CBD5E1] px-3 py-2 text-sm font-mono tabular-nums text-[#0F172A]"
                />
              </div>
              <div>
                <label htmlFor="reg-age" className="block text-xs font-medium text-[#334155] mb-1">
                  Age
                </label>
                <input
                  id="reg-age"
                  type="number"
                  min={1}
                  max={120}
                  required
                  value={regAge}
                  onChange={(e) => setRegAge(e.target.value)}
                  className="w-full border border-[#CBD5E1] px-3 py-2 text-sm font-mono tabular-nums text-[#0F172A]"
                />
              </div>
              <div>
                <label
                  htmlFor="reg-allergies"
                  className="block text-xs font-medium text-[#334155] mb-1"
                >
                  Known Allergies (comma-separated)
                </label>
                <input
                  id="reg-allergies"
                  type="text"
                  value={regAllergies}
                  onChange={(e) => setRegAllergies(e.target.value)}
                  placeholder="e.g. Penicillin, Sulfa"
                  className="w-full border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                />
              </div>
              <div className="sm:col-span-2 flex items-center">
                <label className="flex items-center gap-2 text-xs text-[#0F172A]">
                  <input
                    type="checkbox"
                    checked={regInsured}
                    onChange={(e) => setRegInsured(e.target.checked)}
                  />
                  Verified Campus Health Insurance (70% co-pay discount)
                </label>
              </div>
              <button
                type="submit"
                disabled={authBusy}
                className="px-4 py-2 text-sm font-medium bg-[#0D9488] text-white hover:bg-[#0F766E]"
              >
                Create Patient Account
              </button>
            </form>
          )}

          {authTab === 'admin' && (
            <form
              onSubmit={handleAdminAuthForm}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
            >
              <div className="sm:col-span-2">
                <label
                  htmlFor="admin-passcode"
                  className="block text-xs font-medium text-[#334155] mb-1"
                >
                  {snapshot.adminConfigured
                    ? 'Enter Clinic Admin Passcode'
                    : 'Claim Initial Clinic Admin Passcode (min 8 characters)'}
                </label>
                <input
                  id="admin-passcode"
                  type="password"
                  required
                  minLength={8}
                  value={adminPasscode}
                  onChange={(e) => setAdminPasscode(e.target.value)}
                  placeholder={
                    snapshot.adminConfigured
                      ? 'Enter configured Admin passcode'
                      : 'Set Admin passcode for this clinic instance'
                  }
                  className="w-full border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                />
              </div>
              <button
                type="submit"
                disabled={authBusy}
                className="px-4 py-2 text-sm font-medium bg-[#D97706] text-white hover:bg-[#B45309]"
              >
                {snapshot.adminConfigured ? 'Unlock Admin Desk' : 'Claim & Unlock Admin'}
              </button>
            </form>
          )}

          {authStatus && (
            <p
              className={`text-sm font-medium ${
                authStatus.kind === 'error' ? 'text-[#B91C1C]' : 'text-[#047857]'
              }`}
            >
              {authStatus.text}
            </p>
          )}
        </section>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Color-Coded Role Action Desk */}
        <section id="opd-desk" className="lg:col-span-5 bg-white border border-[#CBD5E1] overflow-hidden">
          {!activeRole && (
            <div>
              <div className="bg-gradient-to-r from-[#EFF6FF] via-[#F0FDFA] to-[#F5F3FF] border-b border-[#CBD5E1] p-5">
                <p className="font-mono text-xs uppercase tracking-wider text-[#1D4ED8] font-semibold">
                  Server-Enforced Authentication Required
                </p>
                <h2 className="text-xl font-semibold text-[#0F172A] mt-0.5">
                  Sign In to Start Clinical Workflows
                </h2>
              </div>
              <div className="p-6 space-y-4">
                <p className="text-sm text-[#475569] leading-relaxed">
                  Every appointment booking, triage score, prescription signature, and CSV export is
                  verified server-side with signed session tokens. Choose a role desk below:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => signInWithCredentials('patient@clinicsync.pk', 'ClinicUser123!')}
                    className="px-4 py-3 text-sm font-medium bg-[#2563EB] text-white hover:bg-[#1D4ED8] text-left transition-colors"
                  >
                    <p className="font-semibold">Patient Desk</p>
                    <p className="text-xs text-[#DBEAFE] mt-0.5">Sana Mir · Book Slots</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => signInWithCredentials('nurse@clinicsync.pk', 'NurseTriage123!')}
                    className="px-4 py-3 text-sm font-medium bg-[#0D9488] text-white hover:bg-[#0F766E] text-left transition-colors"
                  >
                    <p className="font-semibold">Nurse Triage</p>
                    <p className="text-xs text-[#CCFBF1] mt-0.5">Score Vitals &amp; Priority</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => signInWithCredentials('doctor@clinicsync.pk', 'DoctorRx123!')}
                    className="px-4 py-3 text-sm font-medium bg-[#7C3AED] text-white hover:bg-[#6D28D9] text-left transition-colors"
                  >
                    <p className="font-semibold">Doctor Console</p>
                    <p className="text-xs text-[#EDE9FE] mt-0.5">Sign Digital Rx</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthOpen(true);
                      setAuthTab('register');
                    }}
                    className="px-4 py-3 text-sm font-medium bg-[#FFFBEB] border border-[#F59E0B] text-[#92400E] hover:bg-[#FEF3C7] text-left transition-colors"
                  >
                    <p className="font-semibold">Register Patient</p>
                    <p className="text-xs text-[#B45309] mt-0.5">Create New Account</p>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeRole === 'PATIENT' && (
            <form onSubmit={handleBookAppointment}>
              <div className="bg-[#EFF6FF] border-b border-[#BFDBFE] border-t-4 border-t-[#2563EB] p-5">
                <p className="font-mono text-xs uppercase tracking-wider text-[#1D4ED8] font-semibold">
                  Patient Desk · Slot Booking &amp; Billing
                </p>
                <h2 className="text-xl font-semibold text-[#0F172A] mt-0.5">
                  Book Specialist Consultation
                </h2>
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <p className="text-xs font-medium text-[#334155] mb-1">Authenticated Patient</p>
                  <div className="border border-[#BFDBFE] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]">
                    <p className="font-semibold">
                      {selectedPatient?.name ?? session?.user.name} (
                      {selectedPatient?.hasValidInsurance ? 'Insured · 70% Waiver' : 'Standard Fee'})
                    </p>
                    {selectedPatient && (
                      <p className="font-mono text-xs text-[#475569] mt-0.5">
                        ID: {selectedPatient.id} · Allergies:{' '}
                        {selectedPatient.allergies.length > 0
                          ? selectedPatient.allergies.join(', ')
                          : 'None'}{' '}
                        · {selectedPatient.phone}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="book-doctor"
                    className="block text-xs font-medium text-[#334155] mb-1"
                  >
                    Specialist Doctor
                  </label>
                  <select
                    id="book-doctor"
                    value={doctorId}
                    onChange={(e) => {
                      const nextDoc = snapshot.doctors.find((d) => d.id === e.target.value);
                      setDoctorId(e.target.value);
                      if (nextDoc && nextDoc.slots[0]) setSlotTime(nextDoc.slots[0]);
                    }}
                    className="w-full border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A]"
                  >
                    {snapshot.doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} · {d.department} ({d.room})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Colorful Interactive Slot Picker Grid */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-medium text-[#334155]">
                      Interactive Slot Picker ({selectedDoctor?.name})
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#1D4ED8]">
                      Selected: {slotTime}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(selectedDoctor?.slots ?? []).map((slot) => {
                      const bookedBy = doctorTakenSlots.get(slot);
                      const isSelected = slotTime === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setSlotTime(slot)}
                          className={`px-2.5 py-2 text-left border transition-colors ${
                            isSelected
                              ? 'border-[#1D4ED8] bg-[#2563EB] text-white'
                              : bookedBy
                              ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] hover:border-[#F59E0B]'
                              : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46] hover:border-[#059669]'
                          }`}
                        >
                          <p className="font-mono text-xs font-semibold tabular-nums">{slot}</p>
                          <p className="text-[11px] truncate">
                            {bookedBy ? `Booked (${bookedBy})` : 'Available'}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="book-duration"
                      className="block text-xs font-medium text-[#334155] mb-1"
                    >
                      Duration (15–60m)
                    </label>
                    <input
                      id="book-duration"
                      type="number"
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(e.target.value)}
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm font-mono tabular-nums text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="book-payment"
                      className="block text-xs font-medium text-[#334155] mb-1"
                    >
                      Payment Adapter
                    </label>
                    <select
                      id="book-payment"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full border border-[#CBD5E1] bg-white px-2.5 py-2 text-sm text-[#0F172A]"
                    >
                      <option value="JAZZCASH">JazzCash</option>
                      <option value="STRIPE">Stripe</option>
                      <option value="CASH">Cash Desk</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="book-channel"
                      className="block text-xs font-medium text-[#334155] mb-1"
                    >
                      Reminder
                    </label>
                    <select
                      id="book-channel"
                      value={channel}
                      onChange={(e) => setChannel(e.target.value as NotificationChannel)}
                      className="w-full border border-[#CBD5E1] bg-white px-2.5 py-2 text-sm text-[#0F172A]"
                    >
                      <option value="SMS">Twilio SMS</option>
                      <option value="EMAIL">SMTP Email</option>
                      <option value="IN_APP">In-App</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="book-notes"
                    className="block text-xs font-medium text-[#334155] mb-1"
                  >
                    Reason for Visit
                  </label>
                  <input
                    id="book-notes"
                    type="text"
                    value={bookingNotes}
                    onChange={(e) => setBookingNotes(e.target.value)}
                    placeholder="e.g. Chest discomfort follow-up"
                    className="w-full border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                  />
                </div>

                {/* Live Fee Strategy Preview */}
                <div className="bg-[#ECFDF5] border border-[#6EE7B7] p-3 flex items-center justify-between gap-3 text-xs">
                  <span className="font-mono text-[#065F46]">{liveFeePreview.strategy}</span>
                  <span className="font-mono font-semibold text-[#047857] tabular-nums whitespace-nowrap shrink-0">
                    Co-Pay: PKR {liveFeePreview.payable.toLocaleString()}
                  </span>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 text-sm font-medium bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors"
                >
                  Confirm Slot &amp; Pay PKR {liveFeePreview.payable.toLocaleString()}
                </button>
              </div>
            </form>
          )}

          {activeRole === 'NURSE' && (
            <form onSubmit={handleSubmitTriage}>
              <div className="bg-[#F0FDFA] border-b border-[#99F6E4] border-t-4 border-t-[#0D9488] p-5">
                <p className="font-mono text-xs uppercase tracking-wider text-[#0F766E] font-semibold">
                  Nurse Station · Vitals &amp; Priority Triage
                </p>
                <h2 className="text-xl font-semibold text-[#0F172A] mt-0.5">
                  Record Vitals &amp; Triage Priority
                </h2>
              </div>

              <div className="p-6 space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[#475569]">Quick presets:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSpo2('97');
                      setHeartRate('82');
                      setTemperatureC('37.1');
                      setChestPain(false);
                    }}
                    className="px-2.5 py-1 border border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] font-medium hover:border-[#0D9488]"
                  >
                    Routine Stable
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSpo2('88');
                      setHeartRate('136');
                      setTemperatureC('37.8');
                      setChestPain(true);
                    }}
                    className="px-2.5 py-1 border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] font-medium"
                  >
                    Emergency Level 5 (SpO2 88%)
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="triage-appt"
                    className="block text-xs font-medium text-[#334155] mb-1"
                  >
                    Select Patient Visit
                  </label>
                  <select
                    id="triage-appt"
                    value={triageApptId}
                    onChange={(e) => setTriageApptId(e.target.value)}
                    className="w-full border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A]"
                  >
                    {snapshot.appointments
                      .filter((a) => a.status !== 'CANCELLED' && a.status !== 'COMPLETED')
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.id} · {a.patientName} ({a.slotTime} · {formatStatusLabel(a.status)})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="triage-spo2"
                      className="block text-xs font-medium text-[#334155] mb-1"
                    >
                      SpO2 (%)
                    </label>
                    <input
                      id="triage-spo2"
                      type="number"
                      value={spo2}
                      onChange={(e) => setSpo2(e.target.value)}
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="triage-hr"
                      className="block text-xs font-medium text-[#334155] mb-1"
                    >
                      Heart Rate
                    </label>
                    <input
                      id="triage-hr"
                      type="number"
                      value={heartRate}
                      onChange={(e) => setHeartRate(e.target.value)}
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="triage-temp"
                      className="block text-xs font-medium text-[#334155] mb-1"
                    >
                      Temp (°C)
                    </label>
                    <input
                      id="triage-temp"
                      type="number"
                      step="0.1"
                      value={temperatureC}
                      onChange={(e) => setTemperatureC(e.target.value)}
                      className="w-full border border-[#CBD5E1] px-3 py-2 text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-sm text-[#0F172A] pt-1">
                  <input
                    type="checkbox"
                    checked={chestPain}
                    onChange={(e) => setChestPain(e.target.checked)}
                  />
                  Acute chest pain / respiratory distress (triggers Level 5 Red Queue)
                </label>

                <div
                  className={`text-xs border p-3 ${
                    liveTriagePreview.valid && liveTriagePreview.urgencyLevel === 5
                      ? 'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]'
                      : 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]'
                  }`}
                >
                  <p className="font-mono font-semibold">
                    Live Triage Score:{' '}
                    {liveTriagePreview.valid ? liveTriagePreview.queueLabel : liveTriagePreview.error}
                  </p>
                  {liveTriagePreview.valid && liveTriagePreview.urgencyLevel === 5 && (
                    <p className="mt-1">
                      EmergencyTriageFeeStrategy will waive co-pay (PKR 0) and promote visit to #1.
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 text-sm font-medium bg-[#0D9488] text-white hover:bg-[#0F766E] transition-colors"
                >
                  Score Vitals &amp; Update Queue
                </button>
              </div>
            </form>
          )}

          {activeRole === 'DOCTOR' && (
            <form onSubmit={handleIssuePrescription}>
              <div className="bg-[#F5F3FF] border-b border-[#DDD6FE] border-t-4 border-t-[#7C3AED] p-5">
                <p className="font-mono text-xs uppercase tracking-wider text-[#6D28D9] font-semibold">
                  Doctor Console · Digital Rx &amp; Allergy Guard
                </p>
                <h2 className="text-xl font-semibold text-[#0F172A] mt-0.5">
                  Issue Digital Prescription
                </h2>
              </div>

              <div className="p-6 space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[#475569]">Quick Rx:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMedicationName('Amlodipine 5mg');
                      setDosage('1 tab OD × 30 days');
                      setInstructions('Take once daily every morning after breakfast.');
                      setNeedsOverride(false);
                    }}
                    className="px-2.5 py-1 border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9] font-medium hover:border-[#7C3AED]"
                  >
                    Safe: Amlodipine 5mg
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMedicationName('Amoxicillin 500mg');
                      setDosage('1 cap TDS × 5 days');
                      setInstructions('Take every 8 hours after food.');
                    }}
                    className="px-2.5 py-1 border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] font-medium"
                  >
                    Test Allergy Block: Amoxicillin
                  </button>
                </div>

                <div>
                  <label htmlFor="rx-appt" className="block text-xs font-medium text-[#334155] mb-1">
                    Checked-In / Active Visit
                  </label>
                  <select
                    id="rx-appt"
                    value={rxApptId}
                    onChange={(e) => {
                      setRxApptId(e.target.value);
                      setNeedsOverride(false);
                    }}
                    className="w-full border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A]"
                  >
                    {snapshot.appointments
                      .filter((a) => a.status !== 'CANCELLED' && a.status !== 'NO_SHOW')
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.id} · {a.patientName} ({formatStatusLabel(a.status)})
                        </option>
                      ))}
                  </select>
                  {rxTargetPatient && (
                    <p className="font-mono text-xs text-[#B91C1C] mt-1">
                      Documented Allergies:{' '}
                      {rxTargetPatient.allergies.length > 0
                        ? rxTargetPatient.allergies.join(', ')
                        : 'None recorded'}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="rx-med" className="block text-xs font-medium text-[#334155] mb-1">
                    Medication Name
                  </label>
                  <input
                    id="rx-med"
                    type="text"
                    value={medicationName}
                    onChange={(e) => setMedicationName(e.target.value)}
                    placeholder="Try 'Amoxicillin 500mg' on Sana Mir to test allergy block"
                    className="w-full border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="rx-dosage"
                    className="block text-xs font-medium text-[#334155] mb-1"
                  >
                    Dosage &amp; Duration
                  </label>
                  <input
                    id="rx-dosage"
                    type="text"
                    value={dosage}
                    onChange={(e) => setDosage(e.target.value)}
                    className="w-full border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="rx-notes"
                    className="block text-xs font-medium text-[#334155] mb-1"
                  >
                    Instructions
                  </label>
                  <input
                    id="rx-notes"
                    type="text"
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    className="w-full border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A]"
                  />
                </div>

                {needsOverride && (
                  <div className="bg-[#FEF2F2] border border-[#DC2626] p-3 space-y-2">
                    <label
                      htmlFor="rx-override"
                      className="block text-xs font-semibold text-[#991B1B]"
                    >
                      Allergy Conflict Detected — Clinical Override Reason Required
                    </label>
                    <input
                      id="rx-override"
                      type="text"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      placeholder="Document clinical justification (min 5 chars)"
                      className="w-full border border-[#DC2626] bg-white px-3 py-1.5 text-sm text-[#0F172A]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 text-sm font-medium bg-[#7C3AED] text-white hover:bg-[#6D28D9] transition-colors"
                >
                  Sign &amp; Issue Prescription
                </button>
              </div>
            </form>
          )}

          {activeRole === 'ADMIN' && (
            <div>
              <div className="bg-[#FFFBEB] border-b border-[#FDE68A] border-t-4 border-t-[#D97706] p-5">
                <p className="font-mono text-xs uppercase tracking-wider text-[#B45309] font-semibold">
                  Admin &amp; Audit Desk · Daily Reporting
                </p>
                <h2 className="text-xl font-semibold text-[#0F172A] mt-0.5">
                  Daily Queue Export &amp; Schedule Reset
                </h2>
              </div>

              <div className="p-6 space-y-4">
                <p className="text-sm text-[#475569] leading-relaxed">
                  Export the clinic queue with formula-injection-sanitized cells, or restore the
                  clinic schedule to its clean initial morning seed.
                </p>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 text-sm font-medium bg-[#0D9488] text-white hover:bg-[#0F766E] transition-colors"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    Download Daily Queue CSV
                  </button>

                  <button
                    type="button"
                    onClick={handleResetDemo}
                    className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 text-sm font-medium border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    Restore Clean Initial Seed
                  </button>
                </div>

                <div className="border-t border-[#E2E8F0] pt-4 text-xs text-[#475569] space-y-1.5">
                  <p>
                    <strong className="text-[#0F172A]">Doctors on Duty:</strong>{' '}
                    {snapshot.doctors.map((d) => `${d.name} (${d.room})`).join(' · ')}
                  </p>
                  <p>
                    <strong className="text-[#0F172A]">Security Controls:</strong> scrypt password
                    hashes · HMAC-SHA256 Bearer tokens · 3-strike lockouts · IDOR BOLA checks
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right Column: Searchable Queue & Colorful Clinical Feeds */}
        <section id="opd-queue" className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#CBD5E1] border-t-4 border-t-[#2563EB] p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E2E8F0] pb-3 mb-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-[#1D4ED8] font-semibold">
                  Priority Sorted Outpatient Queue
                </p>
                <h2 className="text-xl font-semibold text-[#0F172A]">
                  Live Outpatient Waiting &amp; Schedule Queue
                </h2>
              </div>
              <span className="font-mono text-xs px-2 py-0.5 bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] font-semibold">
                Session: {activeRole ?? 'GUEST'}
              </span>
            </div>

            {/* Queue Search & Status Filter */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="relative flex-1 min-w-[200px]">
                <Search
                  className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  aria-label="Search queue by patient, visit ID, or doctor"
                  value={queueSearch}
                  onChange={(e) => setQueueSearch(e.target.value)}
                  placeholder="Search patient, APT ID, or specialist..."
                  className="w-full border border-[#CBD5E1] pl-8 pr-3 py-1.5 text-xs text-[#0F172A]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 text-xs">
                {(
                  [
                    { id: 'ALL', label: 'All' },
                    { id: 'ACTIVE', label: 'Active' },
                    { id: 'CHECKED_IN', label: 'In Care' },
                    { id: 'COMPLETED', label: 'Done' },
                    { id: 'CANCELLED', label: 'Cancelled' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setQueueFilter(f.id)}
                    className={`px-2.5 py-1 font-medium whitespace-nowrap transition-colors ${
                      queueFilter === f.id
                        ? 'bg-[#2563EB] text-white'
                        : 'bg-[#F8FAFC] border border-[#CBD5E1] text-[#334155] hover:border-[#2563EB]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-xs font-mono uppercase tracking-wider text-[#475569]">
                    <th className="p-2.5 font-medium">Visit</th>
                    <th className="p-2.5 font-medium">Specialist &amp; Slot</th>
                    <th className="p-2.5 font-medium">Triage &amp; Fee</th>
                    <th className="p-2.5 font-medium">State</th>
                    <th className="p-2.5 font-medium">Transitions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredAppointments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-4 text-xs text-[#64748B] text-center">
                        No appointments match the current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredAppointments.map((appt) => (
                      <tr key={appt.id} className="align-top hover:bg-[#F8FAFC]">
                        <td className="p-2.5">
                          <p className="font-mono text-xs font-semibold text-[#1D4ED8]">
                            {appt.id}
                          </p>
                          <p className="font-medium text-[#0F172A]">{appt.patientName}</p>
                        </td>
                        <td className="p-2.5">
                          <p className="text-[#0F172A]">{appt.doctorName}</p>
                          <p className="font-mono text-xs text-[#475569] tabular-nums">
                            {appt.slotTime} · {appt.durationMinutes}m
                          </p>
                        </td>
                        <td className="p-2.5">
                          <p
                            className={`font-mono text-xs font-semibold ${
                              appt.urgencyLevel >= 5 ? 'text-[#DC2626]' : 'text-[#0F766E]'
                            }`}
                          >
                            L{appt.urgencyLevel} ·{' '}
                            {appt.urgencyLevel >= 5 ? 'Emergency' : 'Routine'}
                          </p>
                          <p className="font-mono text-xs text-[#475569] tabular-nums">
                            PKR {appt.feePkr}
                          </p>
                        </td>
                        <td className="p-2.5 font-mono text-[11px] font-semibold">
                          <span className={`inline-block px-2 py-0.5 ${statusBadgeClass(appt.status)}`}>
                            {formatStatusLabel(appt.status)}
                          </span>
                        </td>
                        <td className="p-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            {appt.status === 'CONFIRMED' && (
                              <button
                                type="button"
                                onClick={() => handleTransition(appt.id, 'checkIn')}
                                className="px-2 py-1 text-xs border border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] hover:bg-[#CCFBF1] whitespace-nowrap"
                              >
                                Check In
                              </button>
                            )}
                            {appt.status === 'CHECKED_IN' && (
                              <button
                                type="button"
                                onClick={() => handleTransition(appt.id, 'startConsult')}
                                className="px-2 py-1 text-xs border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9] hover:bg-[#EDE9FE] whitespace-nowrap"
                              >
                                Start Consult
                              </button>
                            )}
                            {appt.status === 'IN_CONSULTATION' && (
                              <button
                                type="button"
                                onClick={() => handleTransition(appt.id, 'complete')}
                                className="px-2 py-1 text-xs border border-[#6EE7B7] bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5] whitespace-nowrap"
                              >
                                Complete
                              </button>
                            )}
                            {(appt.status === 'REQUESTED' || appt.status === 'CONFIRMED') && (
                              <button
                                type="button"
                                onClick={() => handleTransition(appt.id, 'cancel')}
                                className="px-2 py-1 text-xs border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2] whitespace-nowrap"
                              >
                                Cancel
                              </button>
                            )}
                            {appt.status === 'CANCELLED' && (
                              <button
                                type="button"
                                onClick={() => handleTransition(appt.id, 'checkIn')}
                                className="px-2 py-1 text-xs border border-[#CBD5E1] text-[#475569] hover:border-[#DC2626] hover:text-[#B91C1C] whitespace-nowrap"
                                title="Verify Cancelled Check-In Guard"
                              >
                                Test Check-In Guard
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Lower Tabbed Feeds: Prescriptions / Receipts & Alerts / Audit Logs */}
          <div id="opd-records" className="bg-white border border-[#CBD5E1] border-t-4 border-t-[#7C3AED] p-6">
            <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-3 mb-4">
              <button
                type="button"
                onClick={() => setFeedTab('prescriptions')}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  feedTab === 'prescriptions'
                    ? 'bg-[#7C3AED] text-white'
                    : 'bg-[#F8FAFC] border border-[#CBD5E1] text-[#334155]'
                }`}
              >
                Prescriptions ({snapshot.prescriptions.length})
              </button>
              <button
                type="button"
                onClick={() => setFeedTab('billing')}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  feedTab === 'billing'
                    ? 'bg-[#0D9488] text-white'
                    : 'bg-[#F8FAFC] border border-[#CBD5E1] text-[#334155]'
                }`}
              >
                Receipts &amp; Alerts (
                {snapshot.receipts.length + snapshot.notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setFeedTab('audit')}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  feedTab === 'audit'
                    ? 'bg-[#D97706] text-white'
                    : 'bg-[#F8FAFC] border border-[#CBD5E1] text-[#334155]'
                }`}
              >
                Security Audit Log ({snapshot.auditLogs.length})
              </button>
            </div>

            {feedTab === 'prescriptions' && (
              <div className="space-y-3 text-sm">
                {snapshot.prescriptions.map((rx) => {
                  const isRestrictedForViewer =
                    rx.dosage === 'Protected' || rx.dosage === 'Restricted';
                  return (
                    <div
                      key={rx.id}
                      className={`border p-3.5 ${
                        isRestrictedForViewer
                          ? 'border-[#FECACA] bg-[#FEF2F2]/60'
                          : 'border-[#DDD6FE] bg-[#F5F3FF]/60'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#0F172A]">
                            {rx.id} · {rx.medicationName} ({rx.dosage})
                          </p>
                          <p className="font-mono text-xs text-[#475569] mt-0.5">
                            {rx.patientName} ({rx.patientId}) · {rx.doctorName}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleInspectPrescription(rx.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border whitespace-nowrap ${
                            isRestrictedForViewer
                              ? 'border-[#DC2626] bg-white text-[#B91C1C] hover:bg-[#FEF2F2]'
                              : 'border-[#7C3AED] bg-white text-[#6D28D9] hover:bg-[#F5F3FF]'
                          }`}
                        >
                          {isRestrictedForViewer ? (
                            <>
                              <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                              Verify IDOR Guard
                            </>
                          ) : (
                            <>
                              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                              View / Print Slip
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-xs text-[#334155] mt-1.5">{rx.instructions}</p>
                      {rx.overrideReason && (
                        <p className="font-mono text-xs text-[#B91C1C] mt-1">
                          Allergy Override: {rx.overrideReason}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {feedTab === 'billing' && (
              <div className="space-y-3 text-xs">
                {snapshot.receipts.map((r) => (
                  <div
                    key={r.receiptId}
                    className="border border-[#A7F3D0] bg-[#ECFDF5]/60 p-3"
                  >
                    <p className="font-mono font-semibold text-[#065F46]">
                      {r.receiptId} · {r.gateway} · PKR {r.amountPkr} ({r.status})
                    </p>
                    <p className="font-mono text-[#047857] mt-0.5">
                      Ref: {r.externalReference} · Visit {r.appointmentId}
                    </p>
                  </div>
                ))}
                {snapshot.notifications.map((n) => (
                  <div key={n.id} className="border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3">
                    <p className="font-mono font-semibold text-[#1D4ED8]">
                      {n.provider} ({n.channel}) -&gt; {n.recipient}
                    </p>
                    <p className="text-[#334155] mt-0.5">{n.message}</p>
                  </div>
                ))}
              </div>
            )}

            {feedTab === 'audit' && (
              <div className="space-y-2 text-xs font-mono">
                {snapshot.auditLogs.map((log) => (
                  <div key={log.id} className="border-b border-[#E2E8F0] pb-2 last:border-b-0">
                    <span
                      className={`font-semibold ${
                        log.event === 'IDOR_BLOCKED' ||
                        log.event === 'ACCOUNT_LOCKED' ||
                        log.event === 'LOGIN_FAILED'
                          ? 'text-[#DC2626]'
                          : log.event === 'LOGIN_SUCCESS' || log.event === 'PATIENT_REGISTERED'
                          ? 'text-[#059669]'
                          : log.event === 'TRIAGE_SCORED'
                          ? 'text-[#D97706]'
                          : 'text-[#2563EB]'
                      }`}
                    >
                      {log.event}
                    </span>{' '}
                    · <span className="text-[#0F172A]">{log.actor}</span> —{' '}
                    <span className="text-[#475569]">{log.detail}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Printable Digital Prescription Slip Modal */}
      {activeRxSlip && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rx-slip-title"
          className="fixed inset-0 z-50 bg-[#0F172A]/60 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#CBD5E1] max-w-lg w-full overflow-hidden">
            <div className="bg-gradient-to-r from-[#1E3A8A] to-[#0D9488] px-6 py-4 flex items-start justify-between gap-4 text-white">
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-[#CCFBF1]">
                  {projectName} Digital Prescription
                </p>
                <h3 id="rx-slip-title" className="text-xl font-semibold text-white mt-0.5">
                  {activeRxSlip.id} · {activeRxSlip.patientName}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close prescription slip"
                onClick={() => setActiveRxSlip(null)}
                className="p-1 text-white/80 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs bg-[#F8FAFC] border border-[#E2E8F0] p-3 font-mono">
                <div>
                  <span className="text-[#64748B]">Patient ID:</span> {activeRxSlip.patientId}
                </div>
                <div>
                  <span className="text-[#64748B]">Visit:</span> {activeRxSlip.appointmentId}
                </div>
                <div>
                  <span className="text-[#64748B]">Prescriber:</span> {activeRxSlip.doctorName}
                </div>
                <div>
                  <span className="text-[#64748B]">Issued:</span>{' '}
                  {new Date(activeRxSlip.issuedAt).toLocaleString()}
                </div>
              </div>

              <div className="space-y-2 border border-[#DDD6FE] bg-[#F5F3FF]/60 p-4">
                <p className="font-mono text-xs uppercase tracking-wider text-[#6D28D9] font-semibold">
                  Rx Medication Order
                </p>
                <p className="text-lg font-semibold text-[#0F172A]">
                  {activeRxSlip.medicationName} — {activeRxSlip.dosage}
                </p>
                <p className="text-sm text-[#334155]">{activeRxSlip.instructions}</p>
                {activeRxSlip.overrideReason && (
                  <p className="font-mono text-xs text-[#B91C1C] pt-1">
                    Clinical Allergy Override: {activeRxSlip.overrideReason}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveRxSlip(null)}
                  className="px-4 py-2 text-xs font-medium border border-[#CBD5E1] text-[#334155]"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  Print Rx Slip
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
