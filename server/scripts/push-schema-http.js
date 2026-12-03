import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { neon } from '@neondatabase/serverless';
import { env } from '../src/config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function pushSchemaOverHttp() {
  if (!env.databaseUrl) {
    throw new Error('DATABASE_URL is missing in server/.env');
  }

  const sqlPath = path.resolve(__dirname, '../prisma/init.sql');
  const rawDdl = fs.readFileSync(sqlPath, 'utf8').replace(/^\uFEFF/, '');

  // Strip SQL line comments first, then split into individual statements
  const cleaned = rawDdl
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');

  const statements = cleaned
    .split(/;\s*\n/)
    .map((s) => s.trim().replace(/;$/, ''))
    .filter((s) => s.length > 0);

  const sql = neon(env.databaseUrl);
  for (const stmt of statements) {
    try {
      await sql.query(stmt);
    } catch (err) {
      if (!/already exists/i.test(err.message)) {
        throw err;
      }
    }
  }
  console.log(`Executed ${statements.length} DDL statements over Neon HTTPS (port 443).`);
}

pushSchemaOverHttp().catch((err) => {
  console.error('HTTP schema push failed:', err);
  process.exit(1);
});
