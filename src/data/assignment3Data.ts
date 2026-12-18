import {
  AcceptanceCriterion,
  AiUsageStatement,
  LevelCriteria,
  LifecycleStagePlan,
  ProductRisk,
  ReferenceItem,
  RequirementTraceRow,
  StrategyDecision,
  TestCaseSpec,
  TestMetricSpec,
} from '../types/report';

export const STRATEGY_DECISIONS: StrategyDecision[] = [
  {
    decisionArea: 'Overall Approach',
    optionsCompared: 'Risk-based vs. Requirements-based vs. Model-based vs. Exploratory vs. Hybrid',
    chosenOption: 'Risk-Based + Requirements-Based Hybrid',
    justification:
      'PulseCare OPD carries asymmetric clinical and security risks (double-booking slots, IDOR on medical prescriptions, triage mis-prioritization). Requirements-based testing guarantees every FR-01..FR-10 user story works, while risk-based prioritization concentrates deep negative & concurrency testing on booking locks, RBAC, and triage.',
  },
  {
    decisionArea: 'Test Distribution',
    optionsCompared: 'Test Pyramid (unit-heavy) vs. Testing Trophy (integration-heavy) vs. Ice-Cream Cone',
    chosenOption: 'Testing Trophy (Integration-Heavy with Strong Unit Base)',
    justification:
      'Most PulseCare OPD defects occur where Express RBAC middleware, Prisma PostgreSQL transactions, and Redis slot locks interact. Pure mocked unit tests cannot catch SQL unique-index violations, so ~50% of effort targets API/DB integration tests, ~30% fast unit tests on pure rules (Strategy/State/Triage), and ~20% Playwright E2E + static checks.',
  },
  {
    decisionArea: 'Manual vs. Automated',
    optionsCompared: '100% Automated vs. Mostly Manual vs. Targeted Automation + Manual Exploratory',
    chosenOption: 'Automated Core Regression + Manual Exploratory & Clinical UAT',
    justification:
      'A 6-member student team cannot manually re-run 40+ API/booking edge cases before every demo. We automate deterministic unit tests, Supertest RBAC/booking integration suites, and 5 critical Playwright user journeys, while keeping nurse triage board usability and visual layout checks manual.',
  },
  {
    decisionArea: 'Development Practice',
    optionsCompared: 'Strict TDD everywhere vs. BDD everywhere vs. Test-After vs. Targeted Mix',
    chosenOption: 'TDD for Domain Rules + Test-After for CRUD/UI',
    justification:
      'Writing unit tests first (TDD) for TriagePriorityEngine, ConsultationFeeStrategy, and AppointmentState prevents subtle boundary off-by-one bugs. UI views and simple profile CRUD endpoints use Test-After + Playwright checks so frontend layout iteration stays fast.',
  },
  {
    decisionArea: 'Box Approach',
    optionsCompared: 'Black-box vs. White-box vs. Grey-box',
    chosenOption: 'Layered White-Box (Unit), Grey-Box (API/DB), and Black-Box (E2E/UAT)',
    justification:
      'White-box branch testing verifies all state transitions and insurance branches; grey-box integration tests inspect PostgreSQL slot constraints and Redis locks after API calls; black-box E2E tests validate patient & receptionist flows purely through browser UI.',
  },
  {
    decisionArea: 'Regression Strategy',
    optionsCompared: 'Retest All on every commit vs. Selective Regression vs. Test Prioritization',
    chosenOption: 'Risk-Prioritized Selective Regression on PRs + Full Suite Pre-Release',
    justification:
      'Every PR triggers fast unit tests + affected module integration tests (<90s feedback). Before weekly milestone merges and final submission, the full Playwright E2E + security + k6 suite executes.',
  },
  {
    decisionArea: 'Tools Stack',
    optionsCompared: 'Jest vs. Vitest/node:test; Cypress vs. Playwright; JMeter vs. k6; Manual vs. OWASP ZAP',
    chosenOption: 'Vitest / node:test · Supertest · Playwright · k6 · OWASP ZAP · Postman',
    justification:
      'Vitest/node:test runs native ESM TypeScript without Babel friction; Supertest tests Express routes in-process; Playwright handles multi-role browser sessions (Patient + Nurse concurrently); k6 scripts concurrent 50-user slot contention in JS; OWASP ZAP scans for XSS/IDOR; Postman verifies demo API collections.',
  },
];

export const PRODUCT_RISKS: ProductRisk[] = [
  {
    id: 'R-01',
    risk: 'Concurrent Double-Booking of Doctor Consultation Slots',
    featureArea: 'Appointment Booking (FR-01, FR-02)',
    likelihood: 'High',
    impact: 'High',
    testingFocus:
      'Highest priority: k6 parallel burst test (50 virtual patients requesting the exact same slot) verifying Redis NX lock + PostgreSQL unique constraint permit strictly 1 success and 49 HTTP 409 responses.',
  },
  {
    id: 'R-02',
    risk: 'Unauthorized Access (IDOR) to Confidential Patient Prescriptions',
    featureArea: 'Prescriptions & Auth (FR-06, FR-07)',
    likelihood: 'Medium',
    impact: 'High',
    testingFocus:
      'Automated negative Supertest security suite verifying Patient A receives HTTP 403 when requesting Patient B’s prescription UUID, plus OWASP ZAP baseline scan.',
  },
  {
    id: 'R-03',
    risk: 'Triage Priority Misclassification Delaying Urgent Patient Care',
    featureArea: 'Nurse Triage Queue (FR-04, FR-05)',
    likelihood: 'Low',
    impact: 'High',
    testingFocus:
      'Strict TDD boundary value tests on vital-sign thresholds (SpO2 <= 90%, HR > 130 bpm, chest pain flag) ensuring immediate Level-5 Red queue preemption.',
  },
  {
    id: 'R-04',
    risk: 'Duplicate Prescription Submission on Unstable Clinic Wi-Fi',
    featureArea: 'Digital Prescription Pad (FR-06)',
    likelihood: 'High',
    impact: 'High',
    testingFocus:
      'Playwright network-throttling & double-click test verifying idempotency key prevents issuing two identical medication records when the doctor clicks Submit twice.',
  },
  {
    id: 'R-05',
    risk: 'Slow Doctor Schedule Search During 08:30 AM Morning Check-In Rush',
    featureArea: 'Schedule Search & Queue (FR-01, FR-05)',
    likelihood: 'High',
    impact: 'Medium',
    testingFocus:
      'k6 load test against seeded 10,000-appointment database verifying p95 response < 200 ms and zero N+1 query regressions.',
  },
  {
    id: 'R-06',
    risk: 'Payment Webhook Timeout Leaves Appointment Stuck in Pending State',
    featureArea: 'Co-Pay Billing (FR-08)',
    likelihood: 'Medium',
    impact: 'Medium',
    testingFocus:
      'Grey-box integration tests with simulated gateway timeouts verifying appointment reverts to Released/PaymentPending after lock expiry rather than dangling forever.',
  },
  {
    id: 'R-07',
    risk: 'SMS Reminder Delivery Failure Increasing Patient No-Shows',
    featureArea: 'Notifications (FR-09)',
    likelihood: 'Medium',
    impact: 'Low',
    testingFocus:
      'Unit/integration test on NotificationDispatcherFactory confirming Twilio failure logs structured alert and falls back to EmailReminderNotifier.',
  },
];

export const LIFECYCLE_STAGES: LifecycleStagePlan[] = [
  {
    stageNumber: 1,
    stageName: 'Requirements',
    vModelCounterpart: 'Acceptance Testing (UAT)',
    activities: [
      'Walkthrough of FR-01..FR-10 with all 6 team members to remove ambiguous adjectives ("fast", "secure").',
      'Draft measurable Given–When–Then acceptance criteria for every user story.',
      'Check requirement testability before design begins.',
    ],
    owner: 'Anum (Requirements & RTM Lead) + Full Team',
    techniqueOrTool: 'Structured Peer Walkthrough + Acceptance Criteria Checklist',
    expectedOutput: 'Signed-off SRS with testable acceptance criteria (AC-01..AC-04+) and zero ambiguous thresholds.',
    projectExample:
      'Refined "lock account after wrong password" into exact rule: 3 consecutive failed logins within 15 minutes locks account for 15 minutes and returns HTTP 423.',
  },
  {
    stageNumber: 2,
    stageName: 'Design',
    vModelCounterpart: 'System Testing',
    activities: [
      'Review ADR-001 and UML diagrams against quality targets (200ms p95 latency, zero IDOR).',
      'Derive State Transition & Decision Table test cases directly from AppointmentState UML before coding.',
      'Validate OpenAPI contract schemas against frontend UI fields.',
    ],
    owner: 'Talha Mahmood (Team Leader & Architect) + Hooria Bibi (QA Lead)',
    techniqueOrTool: 'Architecture Review Checklist + UML State/Decision Table Derivation',
    expectedOutput: 'Design review sign-off + 16+ pre-code test cases mapped in the RTM.',
    projectExample:
      'Derived TC-13 through TC-16 directly from the AppointmentState UML diagram, catching an undefined transition between CheckedIn and Cancelled.',
  },
  {
    stageNumber: 3,
    stageName: 'Implementation',
    vModelCounterpart: 'Unit Testing',
    activities: [
      'Write TDD unit tests for TriagePriorityEngine, ConsultationFeeStrategy, and AppointmentState.',
      'Enforce ESLint + TypeScript strict mode + Prettier on every PR.',
      'Peer code review checking DTO boundaries and absence of raw SQL/secrets.',
    ],
    owner: 'Talha Mahmood, Manzar Khan & Maryam Iqbal',
    techniqueOrTool: 'Vitest / node:test + ESLint + tsc --noEmit + GitHub PR Review',
    expectedOutput: 'Unit test suite achieving >= 85% branch coverage on domain services.',
    projectExample:
      'TDD test suite for ConsultationFeeStrategy verifies PKR 2,000 standard fee, 70% insured co-pay (PKR 600), and PKR 0 waiver for Level-5 emergency triage.',
  },
  {
    stageNumber: 4,
    stageName: 'Integration',
    vModelCounterpart: 'Integration Testing',
    activities: [
      'Incremental bottom-up integration: Repositories + PostgreSQL/Redis first, then Domain Services, then Express API routes.',
      'Test third-party Adapter contracts (JazzCashAdapter, StripeSandboxAdapter, Twilio stub).',
      'Verify RBAC middleware + ownership checks across endpoints.',
    ],
    owner: 'Manzar Khan (Backend) + Shifa (Database & DevOps)',
    techniqueOrTool: 'Supertest + Dockerized Test PostgreSQL/Redis + Postman Contract Runner',
    expectedOutput: 'API integration matrix passing 100% of happy, validation (400), auth (401/403), and conflict (409) paths.',
    projectExample:
      'Incremental integration test fires two concurrent POST /api/appointments requests for Dr. Sarah’s 10:00 AM slot and verifies PostgreSQL rejects the second with 409 Conflict.',
  },
  {
    stageNumber: 5,
    stageName: 'System',
    vModelCounterpart: 'System Testing (Functional & NFR)',
    activities: [
      'Run end-to-end Playwright browser journeys across Patient, Nurse, and Doctor portals.',
      'Execute k6 load script simulating 50 concurrent clinic check-ins and slot searches.',
      'Run OWASP ZAP automated security scan + cross-browser responsive check.',
    ],
    owner: 'Hooria Bibi (QA Lead) + Maryam Iqbal (Frontend)',
    techniqueOrTool: 'Playwright + k6 + OWASP ZAP + Lighthouse Accessibility',
    expectedOutput: 'System Test Report proving p95 < 200ms, 0 critical OWASP alerts, >= 95% test pass rate.',
    projectExample:
      'Playwright multi-context test logs in as Patient to book a slot, switches to Nurse context to score triage Level 5, and verifies the patient moves to top of Doctor’s live queue.',
  },
  {
    stageNumber: 6,
    stageName: 'Acceptance',
    vModelCounterpart: 'User Acceptance Testing (UAT)',
    activities: [
      'Conduct moderated UAT session with 2 campus clinic staff volunteers and course evaluator.',
      'Walk through realistic morning rush scenarios (walk-in emergency, rescheduling, prescription print).',
      'Log usability friction and verify all acceptance criteria AC-01..AC-04 pass.',
    ],
    owner: 'Anum (UAT Lead) + Full Team + Clinic Volunteers',
    techniqueOrTool: 'Moderated UAT Scripted Scenarios + Observation Log',
    expectedOutput: 'Signed UAT acceptance sheet with zero open Severity-1/2 defects.',
    projectExample:
      'Receptionist volunteer completes check-in + triage scoring for 5 mock patients in under 4 minutes without developer assistance.',
  },
  {
    stageNumber: 7,
    stageName: 'Deployment & Maintenance',
    vModelCounterpart: 'Smoke, Regression & Production Monitoring',
    activities: [
      'Execute post-deploy smoke suite against staging/production URL (login, slot search, health check).',
      'Run full regression suite prior to any hotfix merge.',
      'Monitor Pino structured error logs and 5xx alert rates during demo week.',
    ],
    owner: 'Shifa (DevOps) + Hooria Bibi (QA Lead)',
    techniqueOrTool: 'GitHub Actions Post-Deploy Smoke + Newman/Playwright Smoke + Structured Logs',
    expectedOutput: 'Verified Release Checklist and active Regression Plan for post-release fixes.',
    projectExample:
      'After deploying to Render HTTPS, automated smoke test verifies `/api/health`, renders Patient Slot Search, and confirms DB connection pool latency < 50ms.',
  },
];

export const CORE_TEST_CASES: TestCaseSpec[] = [
  // Feature 1: Appointment Slot Booking & Rescheduling
  {
    id: 'TC-01',
    feature: 'Appointment Booking',
    technique: 'Boundary Value Analysis',
    input: 'patientId="P-101", doctorId="D-04", slotDuration = 14 min (below 15 min minimum)',
    expectedResult: 'HTTP 400 Bad Request — "Consultation duration must be between 15 and 60 minutes."',
    priority: 'High',
    requirementIds: ['FR-01'],
  },
  {
    id: 'TC-02',
    feature: 'Appointment Booking',
    technique: 'Boundary Value Analysis',
    input: 'patientId="P-101", doctorId="D-04", slotDuration = 15 min (exact lower bound)',
    expectedResult: 'HTTP 201 Created — Slot status = REQUESTED, Redis lock acquired.',
    priority: 'High',
    requirementIds: ['FR-01', 'FR-02'],
  },
  {
    id: 'TC-03',
    feature: 'Appointment Booking',
    technique: 'Boundary Value Analysis',
    input: 'patientId="P-101", doctorId="D-04", slotDuration = 60 min (exact upper bound)',
    expectedResult: 'HTTP 201 Created — Slot reserved across four 15-min calendar blocks.',
    priority: 'Medium',
    requirementIds: ['FR-01', 'FR-02'],
  },
  {
    id: 'TC-04',
    feature: 'Appointment Booking',
    technique: 'Boundary Value Analysis',
    input: 'patientId="P-101", activeBookingsCount = 3 (at limit), requests 4th active booking',
    expectedResult: 'HTTP 422 Unprocessable Entity — "Maximum 3 active appointments allowed per patient."',
    priority: 'High',
    requirementIds: ['FR-03'],
  },
  {
    id: 'TC-05',
    feature: 'Appointment Booking',
    technique: 'Equivalence Partitioning',
    input: 'patientPhone = "0300-123456" (invalid short partition; valid PK mobile is 11 digits)',
    expectedResult: 'HTTP 400 Bad Request — Validation error on phone format; no SMS dispatched.',
    priority: 'Low',
    requirementIds: ['FR-01', 'FR-09'],
  },
  {
    id: 'TC-06',
    feature: 'Appointment Booking',
    technique: 'Decision Table',
    input: 'SlotAvailable=Yes, InsuranceValid=Yes, EmergencyTriage=No -> Standard Insured Booking',
    expectedResult: 'Booking CONFIRMED; ConsultationFeeStrategy applies 70% co-pay waiver (PKR 600 due).',
    priority: 'High',
    requirementIds: ['FR-02', 'FR-08'],
  },
  {
    id: 'TC-07',
    feature: 'Appointment Booking',
    technique: 'Decision Table',
    input: 'SlotAvailable=No, InsuranceValid=No, EmergencyTriage=Yes -> Walk-in Level 5 Emergency',
    expectedResult: 'Waitlist preemption creates Emergency Slot; EmergencyTriageFeeStrategy sets upfront fee = PKR 0.',
    priority: 'High',
    requirementIds: ['FR-02', 'FR-04', 'FR-08'],
  },

  // Feature 2: Patient Triage Priority & Queue Assignment
  {
    id: 'TC-08',
    feature: 'Nurse Triage Queue',
    technique: 'Boundary Value Analysis',
    input: 'SpO2 = 90% (critical threshold <= 90%), heartRate = 118 bpm, chestPain = false',
    expectedResult: 'Assigned Urgency Level 5 (Immediate Red Queue); preempts Level 1–3 waiting patients.',
    priority: 'High',
    requirementIds: ['FR-04', 'FR-05'],
  },
  {
    id: 'TC-09',
    feature: 'Nurse Triage Queue',
    technique: 'Boundary Value Analysis',
    input: 'SpO2 = 91% (just above critical 90% bound), temp = 37.2°C, chestPain = false',
    expectedResult: 'Assigned Urgency Level 2 (Routine Queue); keeps chronological check-in order.',
    priority: 'Medium',
    requirementIds: ['FR-04', 'FR-05'],
  },
  {
    id: 'TC-10',
    feature: 'Nurse Triage Queue',
    technique: 'Equivalence Partitioning',
    input: 'SpO2 = 105% (physically impossible > 100% invalid partition)',
    expectedResult: 'HTTP 400 Bad Request — "Oxygen saturation must be between 50% and 100%."',
    priority: 'Medium',
    requirementIds: ['FR-04'],
  },
  {
    id: 'TC-11',
    feature: 'Nurse Triage Queue',
    technique: 'Equivalence Partitioning',
    input: 'User role = "PATIENT" attempts POST /api/triage/score',
    expectedResult: 'HTTP 403 Forbidden — Only authenticated Nurse or Doctor roles can submit triage vitals.',
    priority: 'High',
    requirementIds: ['FR-04', 'FR-07'],
  },

  // Feature 3: Auth Lockout, Lifecycle State & Prescriptions
  {
    id: 'TC-12',
    feature: 'Auth & Prescriptions',
    technique: 'Boundary Value Analysis',
    input: 'Registered user enters wrong password 3 consecutive times within 15 minutes (at threshold = 3)',
    expectedResult: 'HTTP 423 Locked — Account locked in Redis for 15 minutes; security audit log entry recorded.',
    priority: 'High',
    requirementIds: ['FR-07'],
  },
  {
    id: 'TC-13',
    feature: 'Auth & Prescriptions',
    technique: 'State Transition',
    input: 'Valid transition path: Requested -> confirm() -> checkIn() -> startConsult() -> complete()',
    expectedResult: 'Appointment reaches COMPLETED; consultation timestamp saved; prescription pad unlocked.',
    priority: 'High',
    requirementIds: ['FR-02', 'FR-06'],
  },
  {
    id: 'TC-14',
    feature: 'Auth & Prescriptions',
    technique: 'State Transition',
    input: 'Confirmed -> cancel() by patient 4 hours prior to slot',
    expectedResult: 'State transitions to CANCELLED; Redis slot lock released; slot immediately searchable.',
    priority: 'High',
    requirementIds: ['FR-02', 'FR-09'],
  },
  {
    id: 'TC-15',
    feature: 'Auth & Prescriptions',
    technique: 'State Transition',
    input: 'Invalid transition attempt: Cancelled -> checkIn() invoked by receptionist',
    expectedResult: 'HTTP 409 Conflict — AppointmentState throws InvalidTransitionError("Cannot check in a cancelled visit").',
    priority: 'High',
    requirementIds: ['FR-02', 'FR-05'],
  },
  {
    id: 'TC-16',
    feature: 'Auth & Prescriptions',
    technique: 'Equivalence Partitioning',
    input: 'Doctor prescribes "Amoxicillin 500mg" to patient whose profile lists allergy = "Penicillin"',
    expectedResult: 'HTTP 409 Conflict / Clinical Warning — Requires explicit override reason before signing prescription.',
    priority: 'High',
    requirementIds: ['FR-06'],
  },
];

export const ACCEPTANCE_CRITERIA: AcceptanceCriterion[] = [
  {
    id: 'AC-01',
    feature: 'Account Lockout Security (FR-07)',
    given: 'a registered PulseCare OPD patient or staff user with an active unlocked account',
    when: 'they submit an incorrect password three consecutive times within 15 minutes',
    then: 'the account is locked for 15 minutes, subsequent login attempts return HTTP 423 with remaining lockout time, and a security audit log is written.',
  },
  {
    id: 'AC-02',
    feature: 'Zero Double-Booking Concurrency (FR-01, FR-02)',
    given: 'Dr. Sarah has one available slot on Monday at 10:00 AM',
    when: 'two patients submit booking requests for that exact slot simultaneously',
    then: 'strictly one booking transitions to Confirmed while the second receives an HTTP 409 conflict prompt offering the next open 10:15 AM slot.',
  },
  {
    id: 'AC-03',
    feature: 'Emergency Triage Preemption (FR-04, FR-05)',
    given: 'three routine Level-2 patients are waiting in Dr. Sarah’s checked-in queue',
    when: 'a nurse records vitals showing SpO2 = 88% (Urgency Level 5) for an arriving patient',
    then: 'the urgent patient is placed at index #1 of the Doctor’s live queue within 300 ms and upfront co-pay is automatically waived.',
  },
  {
    id: 'AC-04',
    feature: 'Prescription Allergy & Privacy Guard (FR-06, FR-07)',
    given: 'a patient has a documented Penicillin allergy and a signed digital prescription',
    when: 'a doctor attempts to prescribe Amoxicillin without an override reason, or another patient requests that prescription ID',
    then: 'the allergy check blocks submission with a clinical warning, and unauthorized patient access is rejected with HTTP 403 Forbidden.',
  },
];

export const RTM_ROWS: RequirementTraceRow[] = [
  {
    reqId: 'FR-01',
    description: 'Search doctor availability and validate 15–60 min consultation slot inputs',
    feature: 'Appointment Booking',
    linkedTestCaseIds: ['TC-01', 'TC-02', 'TC-03', 'TC-05'],
    linkedAcIds: ['AC-02'],
    notes: 'Full boundary & partition coverage',
  },
  {
    reqId: 'FR-02',
    description: 'Prevent concurrent double-booking and enforce valid AppointmentState transitions',
    feature: 'Appointment Booking',
    linkedTestCaseIds: ['TC-02', 'TC-03', 'TC-06', 'TC-07', 'TC-13', 'TC-14', 'TC-15'],
    linkedAcIds: ['AC-02'],
    notes: 'Covered via State Transition + Decision Table + k6 burst',
  },
  {
    reqId: 'FR-03',
    description: 'Enforce maximum 3 active future appointments per patient account',
    feature: 'Appointment Booking',
    linkedTestCaseIds: ['TC-04'],
    linkedAcIds: [],
    notes: 'Covered at upper boundary (3 -> 4)',
  },
  {
    reqId: 'FR-04',
    description: 'Calculate nurse triage urgency score (1–5) from patient vital signs',
    feature: 'Nurse Triage Queue',
    linkedTestCaseIds: ['TC-07', 'TC-08', 'TC-09', 'TC-10', 'TC-11'],
    linkedAcIds: ['AC-03'],
    notes: 'Covered via BVA + EP + RBAC negative test',
  },
  {
    reqId: 'FR-05',
    description: 'Maintain priority-ordered waiting room queue for checked-in patients',
    feature: 'Nurse Triage Queue',
    linkedTestCaseIds: ['TC-08', 'TC-09', 'TC-15'],
    linkedAcIds: ['AC-03'],
    notes: 'Preemption verified in Playwright multi-role test',
  },
  {
    reqId: 'FR-06',
    description: 'Issue digital prescriptions post-consultation with automated allergy cross-check',
    feature: 'Auth & Prescriptions',
    linkedTestCaseIds: ['TC-13', 'TC-16'],
    linkedAcIds: ['AC-04'],
    notes: 'Allergy block & state dependency covered',
  },
  {
    reqId: 'FR-07',
    description: 'Enforce RBAC permissions, IDOR protection, and 3-strike login lockout',
    feature: 'Auth & Prescriptions',
    linkedTestCaseIds: ['TC-11', 'TC-12'],
    linkedAcIds: ['AC-01', 'AC-04'],
    notes: 'Augmented by OWASP ZAP & Supertest IDOR checks',
  },
  {
    reqId: 'FR-08',
    description: 'Compute consultation co-pay via Strategy and process payment adapters',
    feature: 'Co-Pay Billing',
    linkedTestCaseIds: ['TC-06', 'TC-07'],
    linkedAcIds: ['AC-03'],
    notes: 'Decision Table covers Insured & Emergency waivers',
  },
  {
    reqId: 'FR-09',
    description: 'Dispatch SMS/Email reminders on confirmation and cancellation',
    feature: 'Notifications',
    linkedTestCaseIds: ['TC-05', 'TC-14'],
    linkedAcIds: [],
    notes: 'Covered via Factory mock notifier assertions',
  },
  {
    reqId: 'FR-10',
    description: 'Export daily outpatient clinic queue summary as downloadable CSV for admin audit',
    feature: 'Admin Reporting',
    linkedTestCaseIds: [],
    linkedAcIds: [],
    notes: 'GAP DETECTED: Low-priority reporting requirement currently has 0 pre-code test cases; scheduled for TC-17/TC-18 before Sprint 3.',
  },
];

export const ENTRY_EXIT_CRITERIA: LevelCriteria[] = [
  {
    level: 'Unit',
    entryCriteria: [
      'Module interfaces (`ConsultationFeeStrategy`, `AppointmentState`, `TriageEngine`) compile cleanly under `tsc --noEmit`.',
      'Acceptance thresholds and boundary constants are finalized in `clinicRules.ts`.',
    ],
    exitCriteria: [
      '100% of unit test cases pass with zero skipped assertions.',
      'Statement & branch coverage >= 85% across all domain services and pattern implementations.',
      'Zero ESLint errors or high-severity static analysis warnings.',
    ],
  },
  {
    level: 'Integration',
    entryCriteria: [
      'Unit exit criteria satisfied for all participating domain modules.',
      'Test PostgreSQL 16 + Redis 7 containers migrated and seeded with deterministic clinic fixtures.',
    ],
    exitCriteria: [
      '100% of Supertest API contract, RBAC (401/403), and concurrency lock (409) tests pass.',
      'Zero unresolved database transaction deadlocks or N+1 query budget breaches.',
    ],
  },
  {
    level: 'System',
    entryCriteria: [
      'All core FR-01..FR-09 endpoints and React SPA screens integrated on staging environment.',
      'Integration exit criteria signed off by Backend & QA Leads.',
    ],
    exitCriteria: [
      '>= 95% of planned system test cases pass (100% of High-priority cases must pass).',
      'Zero open Critical or High-severity security/functional defects (IDOR, double-booking, data loss).',
      'k6 load test confirms p95 search latency < 200 ms under 50 concurrent users.',
    ],
  },
  {
    level: 'Acceptance (UAT)',
    entryCriteria: [
      'System testing exited cleanly with zero open Critical/High defects.',
      'Staging URL seeded with realistic clinic doctors, schedules, and walk-in patient personas.',
    ],
    exitCriteria: [
      '100% of BDD acceptance criteria (AC-01..AC-04) demonstrated and signed off by clinic volunteer & instructor.',
      'Zero Severity-1/2 usability blockers preventing end-to-end check-in or prescription printing.',
    ],
  },
];

export const TEST_METRICS: TestMetricSpec[] = [
  {
    name: 'Branch & Statement Code Coverage',
    formula: '(Executed Branches / Total Decision Branches) × 100%',
    target: '>= 85% on domain services, strategies, and state classes',
    owner: 'Talha Mahmood (Team Leader & Architect)',
    whyItMatters:
      'PulseCare OPD’s clinical safety relies on conditional branches—allergy overrides, Level-5 triage thresholds, and cancelled-slot guards. High branch coverage ensures defensive `else` and error-handling branches are actually exercised rather than left untested.',
  },
  {
    name: 'Defect Density',
    formula: 'Confirmed Defects Found / KLOC (Thousand Lines of Source Code)',
    target: '< 1.5 defects / KLOC entering System Testing',
    owner: 'Hooria Bibi (QA Lead)',
    whyItMatters:
      'Tracks which PulseCare OPD module (Booking vs. Triage vs. Billing) accumulates disproportionate bugs per 1,000 lines so the team can pause new features and refactor high-defect modules before deadline.',
  },
  {
    name: 'Defect Leakage Rate',
    formula: '(Defects Found in UAT or Production / Total Defects Found in QA + UAT/Prod) × 100%',
    target: '< 3% (zero critical clinical/security leaks)',
    owner: 'Anum (UAT Lead) & Hooria Bibi (QA Lead)',
    whyItMatters:
      'Measures whether our pre-release Risk-Based Testing Trophy actually catches bugs before clinic staff or evaluators encounter them during live UAT demos.',
  },
];

export const ASSIGNMENT_3_AI_STATEMENT: AiUsageStatement = {
  toolsUsed: 'Gemini (for formatting the Risk Matrix, RTM template, and SVG V-Model diagram layout)',
  purpose:
    'Used to cross-check completeness against ISTQB black-box test design techniques (Equivalence Partitioning, BVA, Decision Table, State Transition) and format structured tables.',
  humanModifications:
    'Our team authored all 7 PulseCare OPD-specific risks (including morning 08:30 AM N+1 check-in rush and prescription double-submit on poor Wi-Fi), designed all 16 concrete test cases with real PKR fees, SpO2 thresholds, and appointment states, intentionally flagged FR-10 CSV Export as an uncovered RTM gap to fix before Sprint 3, and wrote the node:test analytics suite.',
};

export const ASSIGNMENT_3_REFERENCES: ReferenceItem[] = [
  {
    id: 'Ref-1',
    citation:
      'ISTQB. (2023). Certified Tester Foundation Level (CTFL) Syllabus v4.0 — Black-Box Test Techniques & Test Levels.',
  },
  {
    id: 'Ref-2',
    citation:
      'Crispin, L., & Gregory, J. (2009). Agile Testing: A Practical Guide for Testers and Agile Teams. Addison-Wesley.',
  },
  {
    id: 'Ref-3',
    citation:
      'Dodds, K. C. (2018). The Testing Trophy and Testing Classifications. (Justification for integration-heavy JS/TS test distribution).',
  },
  {
    id: 'Ref-4',
    citation:
      'Beck, K. (2002). Test-Driven Development: By Example. Addison-Wesley.',
  },
  {
    id: 'Ref-5',
    citation:
      'Pressman, R. S., & Maxim, B. R. (2020). Software Engineering: A Practitioner’s Approach (9th ed.). McGraw-Hill. (V-Model & Quality Metrics).',
  },
];
