import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env if present, then fallback to root .env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  mongodbUri: process.env.MONGODB_URI || '',
  mongodbDbName: process.env.MONGODB_DB_NAME || 'krikbuzz-live',
  useInMemoryDb: String(process.env.USE_IN_MEMORY_DB || '').toLowerCase() === 'true',
  jwtSecret: process.env.JWT_SECRET || 'dev-krikbuzz-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  simulatorEnabled: String(process.env.SIMULATOR_ENABLED ?? 'true').toLowerCase() !== 'false',
  simulatorIntervalMs: Math.max(1000, Number(process.env.SIMULATOR_INTERVAL_MS) || 3000),
  defaultMatchId: process.env.DEFAULT_MATCH_ID || 'demo',
  aiProvider: (process.env.AI_PROVIDER || 'auto').toLowerCase(),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  groqApiKey: process.env.GROQ_API_KEY || '',
  groqModel: process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
  seedDefaultUsers: String(process.env.SEED_DEFAULT_USERS ?? 'true').toLowerCase() !== 'false',
  adminEmail: process.env.ADMIN_EMAIL || 'admin@krikbuzz.live',
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin@12345',
  adminSignupCode: process.env.ADMIN_SIGNUP_CODE || '',
};

export function getAllowedOrigins() {
  return env.clientOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}
