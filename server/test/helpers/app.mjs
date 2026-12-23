import express from 'express';
import cors from 'cors';
import { config } from '../../config.js';
import { getDb } from '../../db/index.js';
import authRoutes from '../../routes/auth.js';
import botsRoutes from '../../routes/bots.js';
import chatRoutes from '../../routes/chat.js';

/**
 * Builds an Express app wired the same way as server/index.js (minus the
 * listen call and static widget serving) so supertest can drive the real
 * routes, middleware, and SQLite database without opening a port.
 */
export function createTestApp() {
  const app = express();
  app.set('trust proxy', 1);

  getDb();
  app.use(express.json({ limit: '256kb' }));

  const dashboardCors = cors({
    origin(origin, callback) {
      if (!origin || config.clientOrigins.includes(origin) || config.nodeEnv !== 'production') {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by dashboard CORS policy'));
    },
    credentials: true,
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiProvider: config.aiProvider, timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', dashboardCors, authRoutes);
  app.use('/api/bots', dashboardCors, botsRoutes);
  app.use('/api', chatRoutes);

  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    const message = status >= 500 ? 'Internal server error' : err.message;
    res.status(status).json({ error: message });
  });

  return app;
}
