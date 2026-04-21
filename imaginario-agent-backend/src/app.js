// ─────────────────────────────────────────────────────────────────────────────
// src/app.js
// Imaginario — AI Lead Engagement Engine
// Main Express application
// ─────────────────────────────────────────────────────────────────────────────

require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const logger = require('./config/logger');
const { connectWithRetry } = require('./config/database');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

// ── Routes ─────────────────────────────────────────────────────────────────
const leadRoutes = require('./routes/leads');
const replyRoutes = require('./routes/replies');
const n8nRoutes = require('./routes/n8n');

const app = express();
const PORT = process.env.PORT || 3000;

// ─────────────────────────────────────────────────────────────────────────────
// Security & Middleware
// ─────────────────────────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({ origin: process.env.ALLOWED_ORIGINS?.split(',') || '*' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// HTTP request logging
app.use(
  morgan('combined', {
    stream: { write: (msg) => logger.http(msg.trim()) },
    skip: (req) => req.path === '/health',
  })
);

// ── Global rate limiting ────────────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// ── Stricter rate limit for bulk import ────────────────────────────────────
const bulkLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  message: { success: false, error: 'Bulk import rate limit reached.' },
});
app.use('/api/leads/bulk', bulkLimiter);

// ─────────────────────────────────────────────────────────────────────────────
// Routes
// ─────────────────────────────────────────────────────────────────────────────
app.use('/api/leads', leadRoutes);
app.use('/api/reply', replyRoutes);
app.use('/api/n8n', n8nRoutes);

// ── Health check ────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  const mongoose = require('mongoose');
  res.status(200).json({
    status: 'ok',
    service: 'imaginario-ai-agent',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    environment: process.env.NODE_ENV,
  });
});

// ── API root ────────────────────────────────────────────────────────────────
app.get('/api', (req, res) => {
  res.status(200).json({
    service: 'Imaginario AI Lead Engagement Engine',
    version: '1.0.0',
    endpoints: {
      'POST /api/leads': 'Ingest a single lead',
      'POST /api/leads/bulk': 'Bulk import leads (max 100)',
      'GET /api/leads': 'List leads with filters & pagination',
      'GET /api/leads/stats': 'Dashboard statistics',
      'GET /api/leads/:id': 'Get lead by ID with interaction history',
      'DELETE /api/leads/:id': 'Close/unsubscribe a lead',
      'POST /api/reply': 'Process an inbound reply',
      'GET /health': 'Health check',
    },
  });
});

// ── 404 & Error handlers ────────────────────────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

// ─────────────────────────────────────────────────────────────────────────────
// Startup
// ─────────────────────────────────────────────────────────────────────────────
async function start() {
  logger.info('🚀 Starting Imaginario AI Lead Engagement Engine...', {
    env: process.env.NODE_ENV,
    port: PORT,
  });

  await connectWithRetry();

  const server = app.listen(PORT, () => {
    logger.info(`✅ Server listening on port ${PORT}`, {
      url: `http://localhost:${PORT}`,
      apiDocs: `http://localhost:${PORT}/api`,
    });
  });

  // ── Graceful shutdown ───────────────────────────────────────────────────
  const shutdown = async (signal) => {
    logger.info(`${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      const mongoose = require('mongoose');
      await mongoose.connection.close();
      logger.info('MongoDB connection closed. Goodbye.');
      process.exit(0);
    });

    // Force exit after 10s
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  // ── Unhandled rejections ────────────────────────────────────────────────
  process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Promise Rejection', { reason: String(reason), promise });
  });

  process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception — shutting down', { error: error.message, stack: error.stack });
    process.exit(1);
  });
}

start();

module.exports = app;
