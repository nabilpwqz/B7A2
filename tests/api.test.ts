import request from 'supertest';
import { newDb } from 'pg-mem';
import { pool } from '../src/config/database';
import app from '../src/app';

// Setup pg-mem to mock PostgreSQL in-memory
const memDb = newDb();

// Register PostgreSQL built-in functions that pg-mem might need
memDb.public.registerFunction({
  name: 'current_timestamp',
  implementation: () => new Date(),
});

// Setup schema
memDb.public.none(`
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'contributor' CHECK (role IN ('contributor', 'maintainer')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS issues (
    id SERIAL PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('bug', 'feature_request')),
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
    reporter_id INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
  );
`);

// Mock pool.query with pg-mem
const pgMemAdapter = memDb.adapters.createPg();
const originalQuery = pool.query.bind(pool);

(pool as any).query = async (textOrConfig: any, values?: any[]) => {
  let queryText = typeof textOrConfig === 'string' ? textOrConfig : textOrConfig.text;
  let params = values || (typeof textOrConfig === 'object' ? textOrConfig.values : []);

  // pg-mem doesn't natively parse '= ANY($1::int[])', convert to '= ANY($1)' or 'IN (...)'
  if (queryText.includes('= ANY($1::int[])')) {
    if (params && params[0] && Array.isArray(params[0])) {
      const ids = params[0].join(',');
      queryText = queryText.replace('= ANY($1::int[])', `IN (${ids.length > 0 ? ids : 'NULL'})`);
      params = [];
    }
  }

  const client = new pgMemAdapter.Client();
  await client.connect();
  try {
    const res = await client.query(queryText, params);
    return res;
  } finally {
    await client.end();
  }
};

async function runTests() {
  console.log('--- Starting Comprehensive API Verification Suite ---\n');
  let passed = 0;
  let total = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    total++;
    if (condition) {
      console.log(`âœ… PASS: ${testName}`);
      passed++;
    } else {
      console.error(`âŒ FAIL: ${testName}${detail ? ` (${detail})` : ''}`);
    }
  }

  try {
    // ----------------------------------------------------

    console.log(`\nTests Passed: ${passed} / ${total}`);
    if (passed === total) { process.exit(0); } else { process.exit(1); }
  } catch (err) {
    console.error('Test suite exception:', err);
    process.exit(1);
  }
}

runTests();
