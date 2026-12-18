import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { ClinicRepository, AuthViewer } from './src/clinic/repository.ts';
import { revokeSessionToken, verifySessionToken } from './src/clinic/security.ts';
import { NotificationChannel, PaymentMethod } from './src/clinic/patterns.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const repo = new ClinicRepository();

app.disable('x-powered-by');
app.set('trust proxy', 1);

// Security headers (preserve iframe embedding in AI Studio by omitting X-Frame-Options)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  next();
});

app.use(express.json({ limit: '100kb' }));

// Clean 400 error on malformed JSON payloads
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ ok: false, error: 'Malformed JSON request body.' });
    return;
  }
  next(err);
});

// Lightweight in-memory sliding-window rate limiter per IP
function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const recent = (buckets.get(ip) ?? []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        ok: false,
        error: 'Too many requests. Please wait a moment and try again.',
      });
      return;
    }
    recent.push(now);
    buckets.set(ip, recent);
    next();
  };
}

const authLimiter = createRateLimiter(30, 60_000);
const bookingLimiter = createRateLimiter(40, 60_000);

function extractViewer(req: Request): AuthViewer | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const claims = verifySessionToken(token);
  if (!claims) return null;
  return {
    email: claims.email,
    name: claims.name,
    role: claims.role,
    patientId: claims.patientId,
  };
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const viewer = extractViewer(req);
  if (!viewer) {
    res.status(401).json({
      ok: false,
      error: 'Authentication required. Sign in with a valid account to perform this action.',
    });
    return;
  }
  res.locals.viewer = viewer;
  next();
}

const VALID_ACTIONS = new Set([
  'confirm',
  'checkIn',
  'startConsult',
  'complete',
  'cancel',
  'markNoShow',
]);

const VALID_PAYMENT_METHODS = new Set<PaymentMethod>(['JAZZCASH', 'STRIPE', 'CASH']);
const VALID_CHANNELS = new Set<NotificationChannel>(['SMS', 'EMAIL', 'IN_APP']);

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'PulseCare OPD Modular Monolith API' });
});

app.get('/api/clinic/state', (req: Request, res: Response) => {
  const viewer = extractViewer(req);
  res.json(repo.getSnapshot(viewer));
});

app.post('/api/clinic/reset', requireAuth, (req: Request, res: Response) => {
  const viewer = res.locals.viewer as AuthViewer;
  if (viewer.role !== 'ADMIN') {
    res.status(403).json({
      ok: false,
      error: 'HTTP 403 Forbidden: Only Clinic Admin can reset the clinic schedule.',
    });
    return;
  }
  res.json(repo.reset(viewer.name));
});

app.post('/api/auth/login', authLimiter, (req: Request, res: Response) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ ok: false, error: 'Email and password must be valid text strings.' });
    return;
  }
  const result = repo.authenticate(email, password);
  res.status(result.statusCode).json(result);
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    revokeSessionToken(token);
  }
  res.json({ ok: true });
});

app.post('/api/auth/register', authLimiter, (req: Request, res: Response) => {
  const {
    name,
    email,
    password,
    phone,
    age = 25,
    hasValidInsurance = false,
    allergies = [],
  } = req.body ?? {};

  if (
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    typeof phone !== 'string'
  ) {
    res.status(400).json({ ok: false, error: 'Registration fields must be valid text strings.' });
    return;
  }

  const parsedAllergies = Array.isArray(allergies)
    ? allergies.filter((a): a is string => typeof a === 'string')
    : typeof allergies === 'string'
    ? allergies
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean)
    : [];

  const result = repo.registerPatient({
    name,
    email,
    password,
    phone,
    age: Number(age),
    hasValidInsurance: Boolean(hasValidInsurance),
    allergies: parsedAllergies,
  });

  res.status(result.statusCode).json({
    ...result,
    snapshot: result.ok
      ? repo.getSnapshot(
          result.user
            ? {
                email: result.user.email,
                name: result.user.name,
                role: result.user.role,
                patientId: result.user.patientId,
              }
            : null
        )
      : undefined,
  });
});

app.post('/api/auth/admin', authLimiter, (req: Request, res: Response) => {
  const { passcode } = req.body ?? {};
  if (typeof passcode !== 'string') {
    res.status(400).json({ ok: false, error: 'Admin passcode must be a valid text string.' });
    return;
  }
  const result = repo.authenticateOrClaimAdmin(passcode);
  res.status(result.statusCode).json(result);
});

app.post('/api/appointments', bookingLimiter, requireAuth, (req: Request, res: Response) => {
  const viewer = res.locals.viewer as AuthViewer;
  const {
    patientId,
    doctorId,
    slotTime,
    durationMinutes,
    phoneOverride,
    paymentMethod = 'JAZZCASH',
    channel = 'SMS',
    notes,
  } = req.body ?? {};

  if (
    typeof doctorId !== 'string' ||
    typeof slotTime !== 'string' ||
    (patientId !== undefined && typeof patientId !== 'string') ||
    (phoneOverride !== undefined && typeof phoneOverride !== 'string') ||
    (notes !== undefined && typeof notes !== 'string')
  ) {
    res.status(400).json({ ok: false, error: 'Invalid appointment booking payload format.' });
    return;
  }

  if (!VALID_PAYMENT_METHODS.has(paymentMethod as PaymentMethod)) {
    res.status(400).json({ ok: false, error: 'Unsupported payment method.' });
    return;
  }
  if (!VALID_CHANNELS.has(channel as NotificationChannel)) {
    res.status(400).json({ ok: false, error: 'Unsupported notification channel.' });
    return;
  }

  const result = repo.bookAppointment(
    {
      patientId: patientId ?? viewer.patientId ?? '',
      doctorId,
      slotTime,
      durationMinutes: Number(durationMinutes ?? 15),
      phoneOverride,
      paymentMethod: paymentMethod as PaymentMethod,
      channel: channel as NotificationChannel,
      notes,
    },
    viewer
  );

  res.status(result.statusCode).json({
    ...result,
    snapshot: repo.getSnapshot(viewer),
  });
});

app.patch('/api/appointments/:id/transition', requireAuth, (req: Request, res: Response) => {
  const viewer = res.locals.viewer as AuthViewer;
  const id = String(req.params.id ?? '');
  const action = req.body?.action;

  if (typeof action !== 'string' || !VALID_ACTIONS.has(action)) {
    res.status(400).json({ ok: false, error: 'Unsupported appointment transition action.' });
    return;
  }

  const result = repo.transitionAppointment(
    id,
    action as 'confirm' | 'checkIn' | 'startConsult' | 'complete' | 'cancel' | 'markNoShow',
    viewer
  );
  res.status(result.statusCode).json({
    ...result,
    snapshot: repo.getSnapshot(viewer),
  });
});

app.post('/api/triage', requireAuth, (req: Request, res: Response) => {
  const viewer = res.locals.viewer as AuthViewer;
  const { appointmentId, spo2, heartRate, temperatureC, chestPain } = req.body ?? {};

  if (typeof appointmentId !== 'string' || !appointmentId.trim()) {
    res.status(400).json({ ok: false, error: 'Valid appointmentId is required.' });
    return;
  }

  const result = repo.submitTriage(
    {
      appointmentId,
      spo2: Number(spo2),
      heartRate: Number(heartRate),
      temperatureC: Number(temperatureC),
      chestPain: Boolean(chestPain),
    },
    viewer
  );

  res.status(result.statusCode).json({
    ...result,
    snapshot: repo.getSnapshot(viewer),
  });
});

app.post('/api/prescriptions', requireAuth, (req: Request, res: Response) => {
  const viewer = res.locals.viewer as AuthViewer;
  const {
    appointmentId,
    medicationName,
    dosage,
    instructions = '',
    overrideReason,
    idempotencyKey,
  } = req.body ?? {};

  if (
    typeof appointmentId !== 'string' ||
    typeof medicationName !== 'string' ||
    typeof dosage !== 'string' ||
    typeof instructions !== 'string' ||
    (overrideReason !== undefined && typeof overrideReason !== 'string') ||
    (idempotencyKey !== undefined && typeof idempotencyKey !== 'string')
  ) {
    res.status(400).json({ ok: false, error: 'Invalid prescription payload format.' });
    return;
  }

  const result = repo.issuePrescription(
    {
      appointmentId,
      medicationName,
      dosage,
      instructions,
      overrideReason,
      idempotencyKey,
    },
    viewer
  );

  res.status(result.statusCode).json({
    ...result,
    snapshot: repo.getSnapshot(viewer),
  });
});

app.get('/api/prescriptions/:id', requireAuth, (req: Request, res: Response) => {
  const viewer = res.locals.viewer as AuthViewer;
  const rxId = String(req.params.id ?? '');
  const result = repo.getPrescriptionById(rxId, viewer);
  res.status(result.statusCode).json({
    ...result,
    snapshot: repo.getSnapshot(viewer),
  });
});

app.get('/api/reports/daily-csv', requireAuth, (_req: Request, res: Response) => {
  const viewer = res.locals.viewer as AuthViewer;
  if (viewer.role !== 'ADMIN' && viewer.role !== 'DOCTOR' && viewer.role !== 'NURSE') {
    res.status(403).json({
      ok: false,
      error: 'HTTP 403 Forbidden: Only clinic staff or Admin can export daily queue CSV reports.',
    });
    return;
  }
  const csv = repo.exportDailyCsv();
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="pulsecare-daily-queue.csv"');
  res.send(csv);
});

// Global error fallback (never expose stack traces)
app.use((_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  res.status(500).json({ ok: false, error: 'Internal server error.' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT ?? 3000);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`PulseCare OPD server listening on http://localhost:${port}`);
  });
}

startServer();
