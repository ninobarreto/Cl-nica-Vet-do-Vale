import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_SERVICE_DURATIONS,
  VALID_DURATIONS,
  validateBookingInput,
  validateLeadInput,
  type ServiceDurations,
} from './src/lib/validation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Simple sliding-window in-memory rate limiter for API validation routes
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  rateBuckets.set(ip, timestamps);
  // Prevent unbounded memory growth
  if (rateBuckets.size > 2000) {
    const oldestKey = rateBuckets.keys().next().value;
    if (oldestKey) rateBuckets.delete(oldestKey);
  }
  return false;
}

function parseDurationsFromBody(raw: unknown): ServiceDurations {
  if (!raw || typeof raw !== 'object') return DEFAULT_SERVICE_DURATIONS;
  const obj = raw as Record<string, unknown>;
  const pick = (key: keyof ServiceDurations): number => {
    const val = Number(obj[key]);
    return VALID_DURATIONS.includes(val) ? val : DEFAULT_SERVICE_DURATIONS[key];
  };
  return {
    Cardiologista: pick('Cardiologista'),
    Dermatologista: pick('Dermatologista'),
    Ortopedista: pick('Ortopedista'),
    Oftalmologista: pick('Oftalmologista'),
    Castração: pick('Castração'),
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Production security headers (iframe-compatible for AI Studio preview)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use(express.json({ limit: '16kb' }));

  // Health probe
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'clinica-vet-do-vale' });
  });

  // Server-side booking validation & sanitization endpoint
  app.post('/api/validate-booking', (req, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(ip)) {
      res.status(429).json({
        ok: false,
        error: 'Muitas tentativas em sequência. Aguarde um minuto e tente novamente.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const durations = parseDurationsFromBody(body.durations);
    const result = validateBookingInput(body, durations);
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  // Server-side lead validation & sanitization endpoint
  app.post('/api/validate-lead', (req, res) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(ip)) {
      res.status(429).json({
        ok: false,
        error: 'Muitas tentativas em sequência. Aguarde um minuto e tente novamente.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const result = validateLeadInput(body);
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { maxAge: '1d' }));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Clínica Vet do Vale server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
