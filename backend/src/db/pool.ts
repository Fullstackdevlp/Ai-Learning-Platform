import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

console.log('Loaded DATABASE_URL:', process.env.DATABASE_URL
  ? process.env.DATABASE_URL.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@')
  : 'NOT FOUND'
);

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is missing');
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});