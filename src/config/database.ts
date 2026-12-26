import { Pool, PoolConfig } from 'pg';
import { config } from './environment';

const isProduction = config.nodeEnv === 'production';

const poolConfig: PoolConfig = {
  connectionString: config.databaseUrl,
  ssl: isProduction || config.databaseUrl.includes('neon.tech') || config.databaseUrl.includes('supabase.co')
    ? { rejectUnauthorized: false }
    : undefined,
};

export const pool = new Pool(poolConfig);

pool.on('error', (err: Error) => {
  console.error('Unexpected error on idle PostgreSQL client:', err);
});

