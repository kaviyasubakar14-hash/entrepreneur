import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendEnvPath = path.resolve(__dirname, '../.env');
const backendEnvExists = fs.existsSync(backendEnvPath);

if (backendEnvExists) {
  dotenv.config({ path: backendEnvPath, override: false });
}

export const ENV_STATUS = {
  backendEnvFile: 'backend/.env',
  backendEnvExists,
};
