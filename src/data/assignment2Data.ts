import {
  AdrRecord,
  AiUsageStatement,
  AnticipatedIssue,
  AntiPatternSpec,
  ArchitectureComparison,
  ArchitectureNodeDetail,
  DesignPatternSpec,
  ReferenceItem,
  TechTrendEvaluation,
} from '../types/report';

export const ASSIGNMENT_2_FEATURES = [
  {
    code: 'FR-01 / FR-02',
    title: 'Real-Time Slot Booking & Double-Booking Prevention',
    detail:
      'Patients search specialist availability by department and reserve 15–60 minute consultation slots protected by short-lived Redis slot locks and PostgreSQL unique partial indexes.',
  },
  {
    code: 'FR-04 / FR-05',
    title: 'Nurse Triage Scoring & Priority Queue',
    detail:
      'Walk-in and booked patients are scored (Urgency 1–5) from vital signs at reception, dynamically reordering the doctor waiting room queue without disrupting scheduled consultations.',
  },
  {
    code: 'FR-06 / FR-07',
    title: 'Role-Based Digital Prescriptions & Allergy Guard',
    detail:
      'Doctors issue signed digital prescriptions linked to patient medical histories with automated drug-allergy cross-checks and immutable audit trails.',
  },
  {
    code: 'FR-08 / FR-09',
    title: 'Co-Pay Settlement & Multi-Channel Reminders',
    detail:
      'Receptionists/patients settle consultation fees across cash, JazzCash, or Stripe sandbox adapters while automated SMS/Email reminders dispatch 24h and 2h prior.',
  },
];

export const QUALITY_REQUIREMENTS = [
  {
    attribute: 'Consistency & Reliability',
    target: '0 double-booked doctor slots under 50 concurrent booking requests; ACID transaction rollback if fee capture fails.',
  },
  {
    attribute: 'Security & Privacy',
    target: 'Strict RBAC across Patient, Nurse, Doctor, and Admin roles; zero IDOR leakage of clinical notes; bcrypt + short-lived JWT.',
  },
  {
    attribute: 'Performance',
    target: 'p95 doctor slot search latency < 200 ms during 08:30–10:30 AM morning clinic rush; triage queue refresh < 300 ms.',
  },
  {
    attribute: 'Maintainability',
    target: 'Clear module boundaries allowing 6 team members to work in parallel on Booking, Triage, Billing, Prescriptions, DB/DevOps, and QA within a 12-week term.',
  },
];

export const ARCHITECTURE_COMPARISONS: ArchitectureComparison[] = [
  {
    pattern: 'Modular Monolith with Repository Layer',
    fitScore: 'Best Fit',
    strengths: [
      'Enforces strict domain boundaries (Booking, Triage, Prescription, Billing) while keeping ACID PostgreSQL transactions across appointments and payments trivial.',
      'Single Express deployment and shared TypeScript contracts let our 6-member student team iterate rapidly without distributed debugging.',
      'Repository interfaces decouple Prisma SQL queries from domain services so business rules unit-test cleanly in memory.',
    ],
    weaknesses: [
      'Requires team discipline (ESLint module boundary rules) so BillingService does not directly import PrescriptionRepository internals.',
      'Vertical scaling ceiling if deployed across 50+ hospital branches simultaneously (out of scope for single outpatient clinic launch).',
    ],
    verdict: 'Chosen',
  },
  {
    pattern: 'Classic N-Tier MVC (Fat Controllers + Active Record)',
    fitScore: 'Partial Fit',
    strengths: [
      'Fastest initial scaffolding for simple CRUD forms such as clinic room directories.',
      'Familiar three-folder mental model for undergraduate developers.',
    ],
    weaknesses: [
      'Tends to leak business logic (triage scoring, fee waivers, state transitions) into Express route handlers, making unit testing slow without HTTP mocks.',
      'Direct ORM model exposure in controllers risks leaking sensitive patient fields like passwordHash or internal triage flags.',
    ],
    verdict: 'Rejected',
  },
  {
    pattern: 'Microservices Architecture',
    fitScore: 'Over-Engineered',
    strengths: [
      'Allows independent scaling of heavy notification workers or separate clinical compliance zones in multi-region hospital networks.',
    ],
    weaknesses: [
      'Booking a slot, scoring triage, and recording payment require distributed Sagas/two-phase commits instead of a single PostgreSQL transaction.',
      'Running 4–5 Docker services, message brokers, and API gateways consumes excessive DevOps bandwidth for a 6-student, 12-week course project.',
    ],
    verdict: 'Rejected',
  },
];

export const ARCHITECTURE_NODES: ArchitectureNodeDetail[] = [
  {
    id: 'spa',
    title: 'React 19 Patient & Staff SPA',
    layer: 'Presentation Tier',
    protocol: 'HTTPS / JSON REST',
    responsibility:
      'Renders role-scoped portals (Patient Booking, Nurse Triage Board, Doctor Prescription Pad) with client-side Zod validation and optimistic queue updates.',
    technologies: ['React 19', 'TypeScript', 'Tailwind CSS'],
  },
  {
    id: 'gateway',
    title: 'Express API & RBAC Middleware',
    layer: 'Interface & Security Layer',
    protocol: 'JWT Bearer + Zod Schemas',
    responsibility:
      'Validates request DTOs, enforces role permissions (Patient vs. Nurse vs. Doctor), applies rate limiting on login/booking endpoints, and maps domain errors to HTTP status codes.',
    technologies: ['Express 4', 'Zod', 'jsonwebtoken', 'helmet'],
  },
  {
    id: 'domain',
    title: 'Bounded Domain Modules',
    layer: 'Application & Domain Core',
    protocol: 'In-Process TypeScript Interfaces',
    responsibility:
      'Encapsulates BookingStateMachine, TriagePriorityEngine, BillingFeeStrategy, and PrescriptionAllergyValidator—completely isolated from HTTP req/res objects.',
    technologies: ['TypeScript Services', 'State & Strategy Patterns'],
  },
  {
    id: 'repo',
    title: 'Repository & External Adapters',
    layer: 'Infrastructure Abstraction',
    protocol: 'Prisma ORM / Adapter Interfaces',
    responsibility:
      'Translates domain entities to PostgreSQL tables via Prisma repositories while wrapping JazzCash, Stripe, Twilio SMS, and Nodemailer behind uniform Adapter interfaces.',
    technologies: ['Prisma', 'PaymentGatewayAdapter', 'NotificationFactory'],
  },
  {
    id: 'data',
    title: 'PostgreSQL + Redis Slot Lock',
    layer: 'Persistence & Cache Tier',
    protocol: 'TCP / TLS',
    responsibility:
      'PostgreSQL stores relational clinic records with unique slot constraints; Redis holds 5-minute checkout slot locks and failed-login attempt counters.',
    technologies: ['PostgreSQL 16', 'Redis 7'],
  },
];

export const ADR_001: AdrRecord = {
  id: 'ADR-001',
  title: 'Adopt a Modular Monolith with Repository Abstraction over Microservices or Pure MVC',
  status: 'Accepted',
  date: '2026-10-18',
  context:
    'PulseCare OPD must guarantee zero double-bookings when multiple patients reserve morning outpatient slots concurrently, enforce strict RBAC over medical prescriptions, and be delivered by our 6-member team in 12 weeks.',
  options: [
    'Option 1: Classic 3-tier MVC with controllers calling Prisma directly.',
    'Option 2: Modular Monolith organized by clinical domain (Booking, Triage, Prescription, Billing) using explicit Repository & Adapter interfaces.',
    'Option 3: Microservices splitting Booking, Billing, and Notifications into separate Node services with RabbitMQ.',
  ],
  decision:
    'We chose Option 2 (Modular Monolith with Repository Abstraction) backed by PostgreSQL for ACID clinical state and Redis for transient slot locks and login lockout counters.',
  consequences: {
    positive: [
      'Atomic PostgreSQL transactions prevent partial bookings if payment or state updates fail.',
      'Domain modules (Triage, Billing, State Machine) can be unit-tested in milliseconds without HTTP or DB containers.',
      'Single deployment artifact reduces hosting cost and CI runtime while preserving clean module boundaries for future extraction.',
    ],
    negative: [
      'All modules share one PostgreSQL schema, requiring disciplined migration reviews to prevent cross-module table joins.',
      'Team must enforce ESLint import-boundary rules so controllers never bypass services to touch Prisma directly.',
    ],
  },
};

export const DESIGN_PATTERNS: DesignPatternSpec[] = [
  {
    id: 'pattern-factory',
    name: 'Factory Method — NotificationDispatcherFactory',
    category: 'Creational',
    problemSolved:
      'PulseCare OPD dispatches appointment confirmations, 2-hour reminders, and emergency triage alerts across SMS (Twilio), Email (SMTP), and In-App notifications depending on patient preferences and urgency level. Hardcoding provider instantiation inside AppointmentService would scatter API credentials and break open-closed extensibility.',
    participants: [
      'NotificationChannel (enum: SMS, EMAIL, IN_APP)',
      'Notifier (interface: send(recipient, payload))',
      'SmsReminderNotifier / EmailReminderNotifier / InAppPushNotifier',
      'NotificationDispatcherFactory (createNotifier(channel, urgency))',
    ],
    rejectedAlternative:
      'Inline switch/case instantiations (`new TwilioClient()`) inside AppointmentController and TriageService.',
    whyRejected:
      'Duplicated provider initialization across 3 controllers and forced unit tests for booking confirmation to mock raw Twilio HTTP clients instead of a single fake Notifier.',
  },
  {
    id: 'pattern-adapter',
    name: 'Adapter — PaymentGatewayAdapter',
    category: 'Structural',
    problemSolved:
      'Outpatient co-pays must support both local mobile wallets (JazzCash) and card payments (Stripe Sandbox). Each SDK uses incompatible field names (`pp_Amount` in paisa strings vs. `amount` integer cents), signature headers, and callback schemas.',
    participants: [
      'PaymentProcessor (Target interface: charge(intent), verifyWebhook(req))',
      'JazzCashAdapter (wraps legacy JazzCash HMAC payload)',
      'StripeSandboxAdapter (wraps Stripe PaymentIntent SDK)',
      'BillingService (depends only on PaymentProcessor)',
    ],
    rejectedAlternative:
      'Exposing provider-specific conditional branches (`if (method === "JAZZCASH") ... else ...`) directly inside BillingService.',
    whyRejected:
      'Leaked third-party SDK types into domain logic, inflated BillingService complexity, and risked breaking receipt generation whenever a gateway changes webhook payload keys.',
  },
  {
    id: 'pattern-strategy',
    name: 'Strategy — ConsultationFeeStrategy',
    category: 'Behavioral',
    problemSolved:
      'PulseCare OPD computes consultation fees dynamically at check-in: standard specialist visits carry a flat PKR 2,000 fee, insured patients receive a 70% co-pay waiver verified via policy tier, and Level-5 emergency triage cases waive upfront fees to prevent treatment delay.',
    participants: [
      'ConsultationFeeStrategy (interface: calculateFee(ctx): FeeBreakdown)',
      'StandardVisitFeeStrategy',
      'InsuranceCopayFeeStrategy',
      'EmergencyTriageFeeStrategy',
      'BillingContext (selects and executes active strategy)',
    ],
    rejectedAlternative:
      'Subclassing `Appointment` into `InsuredAppointment` and `EmergencyAppointment` or maintaining nested `if/else` pricing ladders.',
    whyRejected:
      'An appointment can transition into emergency priority during nurse triage after initial booking; inheritance cannot change pricing rules at runtime without recreating the entity.',
  },
  {
    id: 'pattern-state',
    name: 'State — AppointmentLifecycleState',
    category: 'Behavioral',
    problemSolved:
      'An outpatient booking follows strict clinical transitions: Requested -> Confirmed -> CheckedIn -> InConsultation -> Completed, alongside Cancelled and NoShow terminal states. Calling `checkIn()` on a Cancelled slot or cancelling an already Completed visit corrupts doctor schedules and billing ledgers.',
    participants: [
      'AppointmentContext (holds current AppointmentState & persists transitions)',
      'AppointmentState (interface: confirm(), checkIn(), complete(), cancel())',
      'RequestedState / ConfirmedState / CheckedInState / CompletedState / CancelledState',
    ],
    rejectedAlternative:
      'Plain string status column checked by scattered `if (status === "CONFIRMED")` guards in 6 controller methods.',
    whyRejected:
      'Side effects (releasing Redis slot locks on Cancel, recording check-in timestamp for triage wait time) get forgotten when transitions are duplicated across controllers.',
  },
];

export const ANTI_PATTERNS: AntiPatternSpec[] = [
  {
    name: 'God Class (Monolithic AppointmentManager Service)',
    symptomInProject:
      'Because appointments touch slot locking, nurse triage scoring, SMS reminders, fee calculation, and prescriptions, developers are tempted to pile all 1,200+ lines into a single `AppointmentManager` class.',
    howDesignAvoidsIt:
      'PulseCare OPD splits responsibilities across four cohesive domain services (`BookingService`, `TriageService`, `BillingService`, `PrescriptionService`), delegating lifecycle rules to `AppointmentState` and fee math to `ConsultationFeeStrategy`. ESLint `max-lines` (300 lines/file) and PR review checklists flag oversized services immediately.',
  },
  {
    name: 'Tight Coupling to ORM / Database (Leaky Prisma Models)',
    symptomInProject:
      'Returning raw Prisma `User` or `Appointment` objects directly from Express controllers leaks sensitive columns (`passwordHash`, `triageInternalNote`) to the browser and binds React components to SQL column names.',
    howDesignAvoidsIt:
      'Every module accesses PostgreSQL strictly through a `Repository` interface (`IAppointmentRepository`, `IPatientRepository`) that maps Prisma records into explicit TypeScript DTOs (`PublicAppointmentDTO`) before leaving the domain layer.',
  },
];

export const CODING_STANDARD = {
  standardName: 'TypeScript Strict Mode + Airbnb TypeScript Style Guide (ESLint & Prettier)',
  rules: [
    'tsconfig.json enables "strict": true, "noImplicitAny": true, and "noUncheckedIndexedAccess": true to catch null patient/slot lookups at compile time.',
    'Naming: PascalCase for classes, interfaces, React components, and DTO types; camelCase for functions/variables; UPPER_SNAKE_CASE for clinical thresholds (MAX_ACTIVE_BOOKINGS = 3).',
    'Formatting: Prettier enforces 2-space indentation, single quotes, trailing commas, and 100-character line width automatically via pre-commit Husky hook.',
    'Boundary Rule: Express route handlers may only parse Zod schemas, call one domain service method, and return formatted DTOs—zero SQL or pricing math in routes.',
  ],
};

export const GIT_WORKFLOW = {
  strategy: 'GitHub Flow (Protected main + Short-Lived Feature Branches)',
  rationale:
    'With 6 team members working in 2-week milestones and continuous demo deployments, Git Flow’s long-lived develop/release branches create unnecessary merge overhead; GitHub Flow keeps main always deployable.',
  branchNaming: 'feat/<req-id>-<short-slug> (e.g. feat/FR-02-redis-slot-lock), fix/<issue>-<slug>, test/<scope>-<slug>',
  commitFormat: 'Conventional Commits: <type>(<module>): <imperative summary> — e.g. feat(triage): add level-5 emergency queue preemption',
  reviewRules: [
    'Direct pushes to main are blocked; every change requires a Pull Request.',
    'Minimum 1 peer approval from a teammate who did not author the branch (security/auth PRs require QA Lead sign-off).',
    'CI pipeline (tsc, ESLint, unit tests) must pass before Merge is enabled; squash-merge keeps main history linear.',
  ],
};

export const ANTICIPATED_ISSUES: AnticipatedIssue[] = [
  {
    id: 'ISS-01',
    category: 'Code quality and technical debt',
    title: 'Duplicated Slot Validation & Magic Numbers Across Booking & Reschedule',
    likelyCause:
      'Under sprint deadline pressure, developers copy-paste 15–60 minute duration checks and max-3-booking limits between `createBooking` and `rescheduleBooking`.',
    impact:
      'Policy updates (e.g., changing clinic opening hours or max active slots) fail in one flow while working in another, causing inconsistent booking rejections.',
    preventivePractice:
      'Centralize slot rules in a single pure validator (`validateSlotWindow.ts`) with named constants in `clinicRules.ts` and enforce ESLint complexity + PR DRY checks.',
  },
  {
    id: 'ISS-02',
    category: 'Error handling and logging',
    title: 'Swallowed Payment / SMS Gateway Exceptions Leaving Silent Unconfirmed Bookings',
    likelyCause:
      'Catching Twilio or JazzCash timeouts with an empty `try/catch` block so the HTTP request still returns `200 OK` without logging a correlation ID.',
    impact:
      'Patients believe their appointment is confirmed when SMS failed or payment webhook dropped, leading to missed clinic visits and reception disputes.',
    preventivePractice:
      'Use a centralized Express error middleware with structured Pino JSON logging (`requestId`, `appointmentId`, `errorCode`) and an explicit `PaymentPending` fallback state.',
  },
  {
    id: 'ISS-03',
    category: 'Security',
    title: 'Broken Object Level Authorization (IDOR) on Patient Prescriptions',
    likelyCause:
      'Checking only `isAuthenticated` JWT validity on `GET /api/prescriptions/:id` without verifying that `req.user.id === prescription.patientId` or `req.user.role === "DOCTOR"`.',
    impact:
      'Any logged-in patient could increment numeric IDs to read another patient’s confidential medical diagnosis and prescribed medications.',
    preventivePractice:
      'Use UUIDv4 identifiers, enforce ownership-aware RBAC guards (`authorizePatientOrAttendingDoctor`) in middleware, and include negative IDOR integration tests in CI.',
  },
  {
    id: 'ISS-04',
    category: 'Security',
    title: 'Hardcoded JWT Secrets or Payment Keys Committed to Git',
    likelyCause:
      'A teammate pastes a sandbox Stripe or Twilio key into `config.ts` during late-night debugging and commits it.',
    impact:
      'Repository exposure compromises patient session signing keys and third-party billing quotas.',
    preventivePractice:
      'Validate required `process.env` variables at boot via Zod (`env.ts`), keep `.env` in `.gitignore` with `.env.example` templates, and enable GitHub Secret Scanning.',
  },
  {
    id: 'ISS-05',
    category: 'Performance and scalability',
    title: 'N+1 Queries When Loading Morning Doctor Schedules & Triage Queue',
    likelyCause:
      'Fetching 40 morning appointments and then running separate `prisma.patient.findUnique()` and `prisma.triageRecord.findFirst()` queries inside a `for` loop.',
    impact:
      'Morning check-in queue latency spikes from 80 ms to >1.8 seconds during 08:30 AM rush hour, stalling the receptionist dashboard.',
    preventivePractice:
      'Use explicit Prisma `include` / SQL `JOIN` projections inside repository methods, add composite indexes on `(doctorId, slotStart)`, and test query counts in integration suites.',
  },
  {
    id: 'ISS-06',
    category: 'Performance and scalability',
    title: 'Concurrent Double-Booking Race Condition on Popular Specialist Slots',
    likelyCause:
      'Two patients click "Confirm 10:00 AM" within 30 milliseconds; both read `status = AVAILABLE` before either writes `CONFIRMED`.',
    impact:
      'Two patients arrive for the same 15-minute slot with Dr. Sarah, creating clinical scheduling chaos.',
    preventivePractice:
      'Acquire a Redis `SET NX EX 300` slot lock during checkout AND enforce a PostgreSQL partial unique index on `(doctorId, slotStart) WHERE status != \'CANCELLED\'`.',
  },
  {
    id: 'ISS-07',
    category: 'Team and integration',
    title: 'Merge Conflicts on `schema.prisma` & `works-on-my-machine` Node/DB Drift',
    likelyCause:
      'Two teammates edit `schema.prisma` simultaneously or run different local PostgreSQL versions without seeded fixtures.',
    impact:
      'Broken migrations block the team for hours before demo day and tests pass locally while failing on CI.',
    preventivePractice:
      'Pin Node 22 via `.nvmrc`, share a `docker-compose.yml` PostgreSQL + Redis dev file (optional local parity), assign schema migration ownership per PR, and run deterministic `prisma/seed.ts`.',
  },
];

export const TECH_TRENDS: TechTrendEvaluation[] = [
  {
    id: 'trend-cicd',
    trend: 'CI/CD Pipelines (GitHub Actions)',
    summary:
      'Automated cloud workflows triggered on pull requests to compile TypeScript, run linters, execute tests, and deploy verified builds.',
    verdict: 'Adopt Now',
    rationale:
      'Free for public/student repositories and eliminates broken `main` merges across our 6-member team. Every PR automatically runs `tsc --noEmit`, ESLint, and `node:test`/Vitest suites in under 90 seconds.',
  },
  {
    id: 'trend-cloud',
    trend: 'Managed Cloud PaaS Deployment (Render / Railway + Managed PostgreSQL)',
    summary:
      'Platform-as-a-Service hosting that builds directly from GitHub branches with automated TLS certificates and managed database backups.',
    verdict: 'Adopt Now',
    rationale:
      'Allows PulseCare OPD to run live over HTTPS for UAT with clinic staff and course presentations without spending weeks configuring Nginx, SSL renewal, or Linux firewall rules on raw VMs.',
  },
  {
    id: 'trend-ai',
    trend: 'AI-Assisted Development (GitHub Copilot / Gemini / Claude)',
    summary:
      'Using LLM coding assistants to draft boilerplate code, types, seed data, and unit test scaffolding.',
    verdict: 'Adopt Now',
    rationale:
      'Accelerates repetitive tasks like Zod DTO schemas, Tailwind form layouts, and Boundary Value test matrices during a tight 12-week semester.',
    guardrails:
      'Prohibited for unreviewed RBAC authorization middleware, Prisma transaction locks, or clinical allergy checks. Every AI-suggested block must be understood line-by-line by the PR author and covered by deterministic tests before merge.',
  },
  {
    id: 'trend-openapi',
    trend: 'API-First Design with OpenAPI 3.1 / Swagger UI',
    summary:
      'Defining formal request/response contracts in OpenAPI YAML/JSON before frontend and backend implementation diverges.',
    verdict: 'Adopt Now',
    rationale:
      'Since Frontend (Maryam Iqbal) and Backend (Talha Mahmood & Manzar Khan) build Patient Booking and Triage endpoints in parallel, generating an OpenAPI contract from Zod schemas prevents payload mismatches during integration.',
  },
  {
    id: 'trend-docker',
    trend: 'Full Production Containerization with Docker & Kubernetes',
    summary:
      'Packaging every runtime tier into multi-stage Docker images orchestrated across container clusters.',
    verdict: 'Adopt Later',
    rationale:
      'We use a lightweight `docker-compose.yml` solely so teammates run identical local PostgreSQL 16 + Redis 7 instances, but skip building/pushing production Docker/Kubernetes manifests right now because PaaS native Node builds meet our single-clinic scale with zero orchestration overhead.',
  },
];

export const ASSIGNMENT_2_AI_STATEMENT: AiUsageStatement = {
  toolsUsed: 'Gemini (for architectural trade-off brainstorming and SVG diagram layout structuring)',
  purpose:
    'Used to brainstorm candidate edge cases for the Anticipated Issues table and refine wording for ADR-001 consequences and UML class diagram participant lists.',
  humanModifications:
    'Our team (led by Talha Mahmood with Manzar Khan, Maryam Iqbal, Hooria Bibi, Shifa, and Anum) selected the PulseCare OPD outpatient clinic domain, rejected Microservices in favor of a Modular Monolith based on our 12-week semester capacity, chose the specific 4 patterns (Factory Method, Adapter, Strategy, State) mapped to PulseCare OPD classes, added concrete PKR fee/triage rules, and verified all citations against course textbooks.',
};

export const ASSIGNMENT_2_REFERENCES: ReferenceItem[] = [
  {
    id: 'Ref-1',
    citation:
      'Gamma, E., Helm, R., Johnson, R., & Vlissides, J. (1994). Design Patterns: Elements of Reusable Object-Oriented Software. Addison-Wesley.',
  },
  {
    id: 'Ref-2',
    citation:
      'Richards, M., & Ford, N. (2020). Fundamentals of Software Architecture: An Engineering Approach. O’Reilly Media.',
  },
  {
    id: 'Ref-3',
    citation:
      'Fowler, M. (2002). Patterns of Enterprise Application Architecture. Addison-Wesley. (Repository & DTO Patterns).',
  },
  {
    id: 'Ref-4',
    citation:
      'Sommerville, I. (2016). Software Engineering (10th ed.). Pearson Education.',
  },
  {
    id: 'Ref-5',
    citation:
      'OWASP Foundation. (2021). Application Security Verification Standard (ASVS) v4.0.3 — Access Control & Broken Object Level Authorization.',
  },
];
