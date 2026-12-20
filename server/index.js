import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { getDb } from './db/index.js';
import authRoutes from './routes/auth.js';
import botsRoutes from './routes/bots.js';
import chatRoutes from './routes/chat.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

// Trust first proxy when deployed on Render / Railway so req.ip reflects visitor IP
app.set('trust proxy', 1);

// Initialize SQLite schema on startup
getDb();

app.use(express.json({ limit: '256kb' }));

// Dashboard API routes use strict origin CORS configured for the dashboard client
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
  res.json({
    ok: true,
    aiProvider: config.aiProvider,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', dashboardCors, authRoutes);
app.use('/api/bots', dashboardCors, botsRoutes);
app.use('/api', chatRoutes);

// Serve the compiled standalone widget bundle (`widget.js`) for <script src="..."> embeds
const widgetDistDir = path.resolve(__dirname, '..', 'widget', 'dist');
app.get('/widget.js', (_req, res) => {
  const widgetPath = path.join(widgetDistDir, 'widget.js');
  if (!fs.existsSync(widgetPath)) {
    return res
      .status(404)
      .type('text/plain')
      .send('widget.js not built yet. Run "npm run build:widget" from project root.');
  }
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, max-age=300');
  return res.sendFile(widgetPath);
});

// Central error handler
app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  const message = status >= 500 ? 'Internal server error' : err.message;
  if (status >= 500) {
    console.error('[Server Error]', err);
  }
  res.status(status).json({ error: message });
});

app.listen(config.port, () => {
  console.log(`Support Bot server listening on http://localhost:${config.port} (AI_PROVIDER=${config.aiProvider})`);
});
