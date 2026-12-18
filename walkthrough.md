# Security Summary

**Reviewed Files:** `server.ts`, `src/clinic/security.ts`, `src/clinic/repository.ts`, `src/clinic/clinicRules.ts`, `src/clinic/patterns.ts`, `src/components/clinic/ClinicSyncApp.tsx`, `src/App.tsx`, `package.json`, `bun.lock`

**Issues Resolved:** 5 verified findings fixed across access control, session lifecycle, request validation, and persistence hygiene; 0 dependency vulnerabilities detected across 261 packages (`bun audit`).

### Issues Resolved

| Category | Severity | File & Line | Summary of Fix |
| :--- | :--- | :--- | :--- |
| Privacy & Access Boundaries | High | `src/clinic/repository.ts:102-211` | Removed internal `accounts` enumeration from `GET /api/clinic/state`, scoped patient receipts/notifications/audit trails strictly by role and ownership, and masked other patients' appointment names and notes from guest/peer views. |
| Session Revocation & Claim Validation | Medium | `src/clinic/security.ts:20-95`, `server.ts:124-131` | Added unique token IDs (`jti`), strict role validation on decoded session claims, defensive password hash hex checks, and `POST /api/auth/logout` server-side token revocation triggered on sign-out. |
| Strict Request Type & Allowlist Checks | Medium | `server.ts:94-95, 114-275`, `src/clinic/repository.ts:446-453` | Enforced strict `typeof === 'string'` type validation across auth, booking, triage, and prescription routes to block JSON type-confusion objects, plus allowlist checks for payment gateways and notification channels. |
| API Response Caching & CSV Header | Low | `server.ts:23-27, 297` | Added `Cache-Control: no-store` and `Pragma: no-cache` headers to all `/api/*` endpoints so clinical data is not cached by intermediaries, and aligned CSV download naming to `pulsecare-daily-queue.csv`. |
| Atomic Storage & Audit Cap | Low | `src/clinic/repository.ts:83-94, 181-193` | Switched store persistence to PID-and-random temporary files with restricted `0600`/`0700` permissions and capped in-memory security audit log retention at 250 entries. |

### Safeguards Verified

| Control | How Verified |
| :--- | :--- |
| Password Storage & Lockout | `scrypt` per-user 16-byte salt hashes verified via `crypto.timingSafeEqual`; 3-strike 15-minute lockout confirmed via automated tests (`src/clinic/repository.test.ts`). |
| Object-Level Authorization | Cross-patient prescription lookup (`RX-200`) blocked with HTTP 403 and recorded in the audit feed for both patient and guest requests. |
| Formula & Markup Safety | CSV exports escape formula-leading characters (`=`, `+`, `-`, `@`); React JSX renders all user fields cleanly with zero `dangerouslySetInnerHTML` or `eval` usage. |
| Client Token Handling | Signed Bearer tokens remain in React component memory only (`src/components/clinic/ClinicSyncApp.tsx`), never persisted in `localStorage` or `sessionStorage`, and are revoked server-side on logout. |
| Security Headers & Body Limits | `express.json({ limit: '100kb' })`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, sliding-window rate limiters, and `no-store` headers verified in `server.ts`. |

## PoC Verification

1. **Unauthenticated & Cross-Patient Snapshot Privacy (`GET /api/clinic/state`)**
   - **Input / Vector:** Unauthenticated `GET /api/clinic/state` request (or authenticated `PATIENT` `P-101` requesting clinic snapshot).
   - **Code Trace:** `server.ts:100-103` extracts `viewer` (`null` or `PATIENT`), calls `repo.getSnapshot(viewer)` (`src/clinic/repository.ts:102-211`).
   - **Verified Result:** Response omits `accounts` completely (`'accounts' in guestSnap === false`), returns empty `receipts` and `notifications` for guests, restricts `PATIENT` `P-101` receipts/notifications to `APT-1001`, and masks peer appointment `patientName` as `'Reserved Slot'` and `notes` as `'Confidential clinical visit'` while preserving `settledRevenuePkr`.

2. **JSON Type-Confusion Login Payload (`POST /api/auth/login`)**
   - **Input / Vector:** `{"email": {"$gt": ""}, "password": {"$ne": ""}}` sent to `/api/auth/login`.
   - **Code Trace:** `server.ts:114-121` validates `typeof email !== 'string' || typeof password !== 'string'` prior to calling `repo.authenticate`.
   - **Verified Result:** Rejected immediately with HTTP `400` and `{ ok: false, error: 'Email and password must be valid text strings.' }`.

3. **Signed-Out Session Replay Prevention (`POST /api/auth/logout`)**
   - **Input / Vector:** Sign in to receive Bearer token, invoke `POST /api/auth/logout` with `Authorization: Bearer <token>`, then replay the same token against `GET /api/prescriptions/RX-200` or `POST /api/appointments`.
   - **Code Trace:** `server.ts:124-131` invokes `revokeSessionToken(token)` (`src/clinic/security.ts:81-87`), storing `claims.jti` in `revokedTokenJtis`; subsequent requests pass through `requireAuth` (`server.ts:74-85`) -> `verifySessionToken` (`src/clinic/security.ts:62-79`), which rejects revoked `jti`.
   - **Verified Result:** Replay attempt returns HTTP `401` (`Authentication required`).

4. **Unsupported Payment Adapter / Notification Channel Rejection (`POST /api/appointments`)**
   - **Input / Vector:** Authenticated booking request passing `paymentMethod: "CRYPTO_INVALID"` or `channel: "FAX_INVALID"`.
   - **Code Trace:** `server.ts:191-198` checks `VALID_PAYMENT_METHODS` and `VALID_CHANNELS`, backed by `src/clinic/repository.ts:446-453`.
   - **Verified Result:** Rejected with HTTP `400` before reaching adapter or factory resolution.

5. **Cross-Patient Prescription Read (`GET /api/prescriptions/RX-200`)**
   - **Input / Vector:** Patient `P-101` (Sana Mir) requests `RX-200` belonging to patient `P-103` (Nadia Hussain).
   - **Code Trace:** `server.ts:276-284` enforces `requireAuth`, passes `viewer` to `repo.getPrescriptionById` (`src/clinic/repository.ts:831-852`).
   - **Verified Result:** Returns HTTP `403` Forbidden and appends an `IDOR_BLOCKED` security audit event.
