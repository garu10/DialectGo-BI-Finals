import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { connectDB } from './config/db.js';
import express from 'express';

const app = express();
const port = env.PORT || 5001;

// Health Endpoint
app.get('/health/ready', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Professional Startup Sequence
const bootstrap = async () => {
  const startTime = Date.now();

  try {
    // 1. Log process initialization
    logger.info({
      event: 'process_bootstrap',
      env: env.NODE_ENV,
      nodeVersion: process.version,
      pid: process.pid,
    }, 'Initializing Backend API');

    // 2. Config & Validation (Joi already passed)
    logger.info({ event: 'config_validated' }, 'Environment validated successfully');

    // 3. Verify Database Connection
    await connectDB(); // Ensure this function logs a dependency_check event

    // 4. Start HTTP Server
    app.listen(port, '0.0.0.0', () => {
      const elapsed = Date.now() - startTime;
      logger.info({
        event: 'server_ready',
        port: port,
        host: '0.0.0.0',
        startupDurationMs: elapsed,
        healthCheck: `http://localhost:${port}/health/ready`,
      }, `Server ready to receive traffic on port ${port} (${elapsed}ms)`);
    });

  } catch (error) {
    logger.fatal({
      event: 'startup_failure',
      err: {
        message: error.message,
        stack: error.stack,
      },
    }, 'Fatal error encountered during server bootstrap. Exiting process.');
    process.exit(1);
  }
};

bootstrap();

export default app;
