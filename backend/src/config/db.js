import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { env } from './env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let memoryServer = null;
let connectedMode = 'disconnected';

function resolveMemoryServerOptions() {
  const options = {};
  if (process.env.MONGOMS_SYSTEM_BINARY || process.env.MONGOMS_DOWNLOAD_DIR) {
    return options;
  }

  // Prefer an already-cached workspace binary so local startup works offline
  // without writing to the user's global home cache directory.
  const candidateDirs = [
    path.resolve(__dirname, '../../node_modules/.cache/mongodb-memory-server'),
    path.resolve(__dirname, '../../../node_modules/.cache/mongodb-memory-server'),
  ];

  const existingCacheDir = candidateDirs.find((dir) => fs.existsSync(dir));
  const downloadDir = existingCacheDir || candidateDirs[0];
  options.binary = { downloadDir };

  if (existingCacheDir) {
    const entries = fs.readdirSync(existingCacheDir);
    const mongodBinary = entries.find((name) => /^mongod/i.test(name));
    if (mongodBinary) {
      options.binary.systemBinary = path.join(existingCacheDir, mongodBinary);
    }
  }

  return options;
}

export async function connectDB({ uri, forceInMemory = false } = {}) {
  const targetUri = uri ?? env.mongodbUri;
  const useMemory = forceInMemory || env.useInMemoryDb;

  if (mongoose.connection.readyState === 1) {
    return { mode: connectedMode, host: mongoose.connection.host };
  }

  mongoose.set('strictQuery', true);

  if (targetUri && !useMemory) {
    await mongoose.connect(targetUri, {
      dbName: env.mongodbDbName,
      serverSelectionTimeoutMS: 10000,
    });
    connectedMode = 'mongodb-atlas';
    console.log(`[DB] Connected to MongoDB (${mongoose.connection.host}, db: ${mongoose.connection.name})`);
    return { mode: connectedMode, host: mongoose.connection.host, name: mongoose.connection.name };
  }

  if (useMemory) {
    if (env.isProd) {
      console.warn(
        '[DB] WARNING: USE_IN_MEMORY_DB=true in production mode. Data will NOT persist across restarts. Configure MONGODB_URI for MongoDB Atlas.'
      );
    }
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const memOptions = resolveMemoryServerOptions();
    memoryServer = await MongoMemoryServer.create(memOptions);
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    connectedMode = 'mongodb-memory-server';
    console.log('[DB] Connected to in-memory MongoDB server (dev/test mode)');
    return { mode: connectedMode, host: 'in-memory' };
  }

  throw new Error(
    'MONGODB_URI is not configured. Set MONGODB_URI to your MongoDB Atlas connection string in backend/.env (or set USE_IN_MEMORY_DB=true for local testing).'
  );
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  connectedMode = 'disconnected';
}

export function getDBStatus() {
  const stateMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return {
    state: stateMap[mongoose.connection.readyState] || 'unknown',
    mode: connectedMode,
    ready: mongoose.connection.readyState === 1,
    name: mongoose.connection.name || null,
  };
}
