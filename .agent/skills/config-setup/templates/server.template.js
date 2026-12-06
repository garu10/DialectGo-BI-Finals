import app from './index.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { connectDB } from './config/db.js';

const port = env.PORT || 5001;

const bootstrap = async () => {
  const startTime = Date.now();

  try {
    logger.info({ event: 'process_bootstrap', env: env.NODE_ENV }, 'Initializing Backend API');
    
    await connectDB();

    app.listen(port, '0.0.0.0', () => {
      const elapsed = Date.now() - startTime;
      logger.info({
        event: 'server_ready',
        port: port,
        startupDurationMs: elapsed,
      }, `Server ready on port ${port}`);
    });
  } catch (error) {
    logger.fatal({ event: 'startup_failure', err: error }, 'Fatal error during bootstrap');
    process.exit(1);
  }
};

bootstrap();
