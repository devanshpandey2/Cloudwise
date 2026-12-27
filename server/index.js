import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  estimateWorkload,
  validateWorkload,
  WorkloadValidationError,
} from '../shared/engine.js';
import { RATE_CARD, TRAFFIC_TEMPLATES } from '../shared/rateCard.js';
import * as db from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();

const allowedOrigins = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (process.env.RENDER) app.set('trust proxy', 1);

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
// Only allow cross-origin calls from CLIENT_ORIGIN. Same-origin calls need no CORS.
app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : false }));
app.use(express.json({ limit: '100kb' }));

/* ------------------------------ Rate limiting ------------------------------ */

const rateBuckets = new Map();

function rateLimit({ name, windowMs, max }) {
  return (req, res, next) => {
    const now = Date.now();
    const key = `${name}:${req.ip}`;
    let bucket = rateBuckets.get(key);
    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      rateBuckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
      return res.status(429).json({ error: 'TooManyRequests', message: 'Too many requests. Wait a moment and try again.' });
    }
    return next();
  };
}

const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of rateBuckets) {
    if (now >= bucket.resetAt) rateBuckets.delete(key);
  }
}, 60_000);
cleanupTimer.unref();

app.use('/api', rateLimit({ name: 'api', windowMs: 60_000, max: 120 }));
const writeLimit = rateLimit({ name: 'write', windowMs: 60_000, max: 10 });

/* -------------------------------- Admin key -------------------------------- */

const adminKey = process.env.ADMIN_KEY || '';
const MAX_SCENARIOS = 100;

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) {
    crypto.timingSafeEqual(right, right);
    return false;
  }
  return crypto.timingSafeEqual(left, right);
}

function requireAdmin(req, res, next) {
  if (!adminKey) {
    return res.status(403).json({ error: 'AdminKeyNotConfigured', message: 'ADMIN_KEY is not set on the server, so deleting is disabled.' });
  }
  const given = req.get('x-admin-key') || '';
  if (!given || !safeEqual(given, adminKey)) {
    return res.status(401).json({ error: 'Unauthorized', message: 'A valid admin key is required for this action.' });
  }
  return next();
}

const commit =
  process.env.RENDER_GIT_COMMIT ||
  process.env.VERCEL_GIT_COMMIT_SHA ||
  process.env.COMMIT_SHA ||
  'local';

/* ---------------------------------- Health --------------------------------- */

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'CloudWise',
    problem: 2,
    roll_no: process.env.ROLL_NO || 'LOCAL-DEV',
    commit: String(commit).slice(0, 7),
    problemNumber: 2,
    commitHash: String(commit).slice(0, 7),
    database: db.dbInfo(),
    rateCardVersion: RATE_CARD.rateCardVersion,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/rate-card', (req, res) => {
  res.json({ rateCard: RATE_CARD, trafficTemplates: TRAFFIC_TEMPLATES });
});

/* --------------------------------- Estimate -------------------------------- */

app.post('/api/estimate', (req, res) => {
  const check = validateWorkload(req.body);
  if (!check.ok) {
    return res.status(400).json({
      error: 'ValidationError',
      message: 'Some workload fields are invalid.',
      details: check.errors,
    });
  }
  const estimate = estimateWorkload(check.value);
  return res.json(estimate);
});

/* -------------------------------- Scenarios -------------------------------- */

function compactEstimate(estimate) {
  const { recommendation, metrics, costs, traffic } = estimate;
  return {
    recommendation: {
      serviceKey: recommendation.serviceKey,
      serviceModel: recommendation.serviceModel,
      deploymentKey: recommendation.deploymentKey,
      deploymentModel: recommendation.deploymentModel,
      serviceReason: recommendation.serviceReason,
      deploymentReason: recommendation.deploymentReason,
      recommendedOptionId: recommendation.recommendedOptionId,
      monthlyOptionName: recommendation.monthlyOptionName,
      monthlyCost: recommendation.monthlyCost,
      requiredInstancesPeak: recommendation.requiredInstancesPeak,
      recommendedVm: recommendation.recommendedVm,
    },
    metrics,
    costs: {
      common: costs.common,
      options: costs.options,
      recommendedOptionId: costs.recommendedOptionId,
      lowestOptionId: costs.lowestOptionId,
    },
    traffic: {
      templateId: traffic.templateId,
      templateName: traffic.templateName,
      peakRps: traffic.peakRps,
      hourlyRps: traffic.hourlyRps,
      factors: traffic.factors,
      hourly: traffic.hourly,
    },
  };
}

function scenarioResponse(record, estimate) {
  return {
    id: record.id,
    name: record.name,
    workload: estimate.workload,
    createdAt: record.createdAt,
    estimate: compactEstimate(estimate),
  };
}

const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

app.get('/api/scenarios', asyncRoute(async (req, res) => {
  const records = await db.listScenarios();
  const scenarios = [];
  for (const record of records) {
    const check = validateWorkload(record.workload);
    if (!check.ok) continue;
    const estimate = estimateWorkload(check.value);
    scenarios.push(scenarioResponse(record, estimate));
  }
  res.json({
    count: scenarios.length,
    storage: db.dbInfo(),
    scenarios,
  });
}));

app.post('/api/scenarios', writeLimit, asyncRoute(async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const payload = body.workload && typeof body.workload === 'object'
    ? { ...body.workload, name: body.name ?? body.workload.name }
    : body;

  const check = validateWorkload(payload);
  if (!check.ok) {
    return res.status(400).json({
      error: 'ValidationError',
      message: 'Some workload fields are invalid.',
      details: check.errors,
    });
  }

  const existing = await db.listScenarios();
  if (existing.length >= MAX_SCENARIOS) {
    return res.status(409).json({
      error: 'ScenarioLimitReached',
      message: `The scenario library is full (${MAX_SCENARIOS}). Delete a scenario first.`,
    });
  }

  const estimate = estimateWorkload(check.value);
  const saved = await db.createScenario({ name: check.value.name, workload: check.value });
  return res.status(201).json({
    scenario: {
      ...scenarioResponse(saved, estimate),
      fullEstimate: estimate,
    },
  });
}));

app.get('/api/scenarios/:id', asyncRoute(async (req, res) => {
  const { id } = req.params;
  if (!/^[a-zA-Z0-9_-]{6,80}$/.test(id)) {
    return res.status(400).json({ error: 'InvalidId', message: 'Scenario id is not valid.' });
  }
  const record = await db.getScenario(id);
  if (!record) return res.status(404).json({ error: 'NotFound', message: 'Scenario not found.' });
  const check = validateWorkload(record.workload);
  if (!check.ok) return res.status(422).json({ error: 'InvalidStoredWorkload', message: 'Stored workload is invalid.' });
  const estimate = estimateWorkload(check.value);
  return res.json({ scenario: { ...scenarioResponse(record, estimate), fullEstimate: estimate } });
}));

app.delete('/api/scenarios/:id', writeLimit, requireAdmin, asyncRoute(async (req, res) => {
  const { id } = req.params;
  if (!/^[a-zA-Z0-9_-]{6,80}$/.test(id)) {
    return res.status(400).json({ error: 'InvalidId', message: 'Scenario id is not valid.' });
  }
  const deleted = await db.deleteScenario(id);
  if (!deleted) return res.status(404).json({ error: 'NotFound', message: 'Scenario not found.' });
  return res.json({ ok: true, id });
}));

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'NotFound', message: 'API route not found.' });
});

/* --------------------------- Production frontend --------------------------- */

const distDir = path.resolve(__dirname, '../dist');
const indexFile = path.join(distDir, 'index.html');

if (fs.existsSync(indexFile)) {
  app.use(express.static(distDir, { index: false, maxAge: '1h' }));
  app.get('*', (req, res) => {
    res.sendFile(indexFile);
  });
}

/* -------------------------------- Error handler ---------------------------- */

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof WorkloadValidationError) {
    return res.status(400).json({ error: 'ValidationError', message: error.message, details: error.errors });
  }
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'PayloadTooLarge', message: 'Request body is too large.' });
  }
  if (error instanceof SyntaxError && 'body' in error) {
    return res.status(400).json({ error: 'InvalidJson', message: 'Request body must be valid JSON.' });
  }
  console.error('[api] Unhandled error:', error);
  const storageFailure = /Mongo|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|Server selection/i.test(String(error?.name) + String(error?.message));
  return res.status(storageFailure ? 503 : 500).json({
    error: storageFailure ? 'StorageUnavailable' : 'ServerError',
    message: storageFailure ? 'Scenario storage is not available right now.' : 'Unexpected server error.',
  });
});

/* ---------------------------------- Start ---------------------------------- */

const PORT = Number(process.env.PORT) || 5000;
const HOST = process.env.RENDER ? '0.0.0.0' : process.env.HOST || '127.0.0.1';

await db.connectDb();

const server = app.listen(PORT, HOST, () => {
  console.log(`[api] CloudWise API is running at http://${HOST}:${PORT}`);
  console.log(`[api] Health check: http://${HOST}:${PORT}/health`);
});

async function shutdown() {
  server.close(async () => {
    await db.closeDb();
    process.exit(0);
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
