import app from './app.js';
import { env } from './config/env.js';
import { pingDb } from './config/db.js';
import { logger } from './config/logger.js';

const bootstrap = async () => {
  const startTime = Date.now();
  try {
    logger.info({ event: 'process_bootstrap', env: env.NODE_ENV }, 'Initializing DialectGo BI API');
    await pingDb();
    logger.info({ event: 'db_connected', database: env.DB_NAME }, 'MySQL connection pool ready');

    app.listen(env.PORT, '0.0.0.0', () => {
      logger.info(
        { event: 'server_ready', port: env.PORT, startupDurationMs: Date.now() - startTime },
        `DialectGo BI API listening on http://localhost:${env.PORT}`
      );
    });
  } catch (err) {
    logger.fatal({ event: 'startup_failure', err }, 'Failed to start API server');
    process.exit(1);
  }
};

bootstrap();

