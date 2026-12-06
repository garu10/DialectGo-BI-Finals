import express from 'express';
import { env } from './config/env.js';

import cors from 'cors';

const app = express();

app.use(cors({
  origin: env.NODE_ENV === 'production' 
    ? (env.ALLOWED_ORIGINS ? env.ALLOWED_ORIGINS.split(',') : []) 
    : '*'
}));

// Protect against JSON payload DoS attacks
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ limit: '100kb', extended: true }));

// Health Endpoint
app.get('/health/ready', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// DO NOT call app.listen() here! Export the app for testing.
export default app;
