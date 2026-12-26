import app from './app';
import { config } from './config/environment';
import { pool } from './config/database';
import { initializeDatabase } from './config/initDb';

const PORT = config.port;

const startServer = async () => {
  try {
    // Attempt database initialization
    await initializeDatabase();
    console.log('Database connected and tables verified.');
  } catch (error) {
    console.warn(
      'Database connection/initialization warning (server will still start, please verify DB credentials):',
      error instanceof Error ? error.message : error
    );
  }

  const server = app.listen(PORT, () => {
    console.log(`===============================================`);
    console.log(`  DevPulse API Server is running on port ${PORT}`);
    console.log(`  Local URL: http://localhost:${PORT}`);
    console.log(`  Environment: ${config.nodeEnv}`);
    console.log(`===============================================`);
  });

  const shutdown = async (signal: string) => {
    console.log(`\nReceived ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      console.log('HTTP server closed.');
      try {
        await pool.end();
        console.log('PostgreSQL pool closed.');
      } catch (err) {
        console.error('Error closing pool:', err);
      }
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

startServer();

