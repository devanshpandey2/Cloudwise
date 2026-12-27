import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';

/**
 * Scenario storage.
 * - If MONGODB_URI is set, scenarios live in MongoDB Atlas.
 * - Otherwise CloudWise uses a local JSON file so the app still works in class or offline.
 */
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'scenarios.json');

let storageMode = 'local-json';
let ScenarioModel = null;

const scenarioSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    workload: { type: mongoose.Schema.Types.Mixed, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false },
);

function toPublic(doc) {
  const raw = typeof doc?.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(raw._id),
    name: raw.name,
    workload: raw.workload,
    createdAt: raw.createdAt instanceof Date ? raw.createdAt.toISOString() : new Date(raw.createdAt).toISOString(),
  };
}

export async function connectDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri || !/^mongodb(\+srv)?:\/\//.test(uri)) {
    storageMode = 'local-json';
    console.log('[db] MONGODB_URI is not set. Using the local JSON store (.data/scenarios.json).');
    return dbInfo();
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 6000,
      ...(process.env.MONGODB_DB ? { dbName: process.env.MONGODB_DB } : {}),
    });
    ScenarioModel = mongoose.models.Scenario || mongoose.model('Scenario', scenarioSchema);
    storageMode = 'mongodb';
    console.log(`[db] Connected to MongoDB Atlas (database: ${mongoose.connection.name}).`);
  } catch (error) {
    storageMode = 'local-json';
    ScenarioModel = null;
    console.warn(`[db] MongoDB Atlas connection failed: ${error.message}`);
    console.warn('[db] Falling back to the local JSON store so the app can still run.');
  }
  return dbInfo();
}

async function readLocal() {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function writeLocal(list) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(list, null, 2), 'utf8');
}

export async function listScenarios() {
  if (ScenarioModel) {
    const docs = await ScenarioModel.find({}).sort({ createdAt: -1 }).limit(100).lean();
    return docs.map(toPublic);
  }
  const list = await readLocal();
  return [...list]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 100)
    .map(toPublic);
}

export async function getScenario(id) {
  if (ScenarioModel) {
    const doc = await ScenarioModel.findById(id).lean();
    return doc ? toPublic(doc) : null;
  }
  const list = await readLocal();
  const found = list.find((item) => item._id === id || item.id === id);
  return found ? toPublic(found) : null;
}

export async function createScenario({ name, workload }) {
  const id = crypto.randomUUID();
  const createdAt = new Date();
  if (ScenarioModel) {
    const doc = await ScenarioModel.create({ _id: id, name, workload, createdAt });
    return toPublic(doc);
  }
  const list = await readLocal();
  const record = { _id: id, name, workload, createdAt: createdAt.toISOString() };
  list.unshift(record);
  await writeLocal(list);
  return toPublic(record);
}

export async function deleteScenario(id) {
  if (ScenarioModel) {
    const deleted = await ScenarioModel.findByIdAndDelete(id).lean();
    return Boolean(deleted);
  }
  const list = await readLocal();
  const next = list.filter((item) => (item._id || item.id) !== id);
  if (next.length === list.length) return false;
  await writeLocal(next);
  return true;
}

export function dbInfo() {
  const connected = storageMode === 'mongodb' && mongoose.connection.readyState === 1;
  return {
    mode: connected ? 'mongodb-atlas' : 'local-json',
    connected,
    persistentCloud: connected,
    ...(connected ? { database: mongoose.connection.name } : { note: 'Local file fallback. Set MONGODB_URI for MongoDB Atlas.' }),
  };
}

export async function closeDb() {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}
