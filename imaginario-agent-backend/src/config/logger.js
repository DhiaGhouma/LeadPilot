// ─────────────────────────────────────────────────────────────────────────────
// src/config/logger.js
// Imaginario — Structured logging with Winston + daily rotation
// ─────────────────────────────────────────────────────────────────────────────

const { createLogger, format, transports } = require('winston');
require('winston-daily-rotate-file');
const path = require('path');

const { combine, timestamp, printf, colorize, errors, json } = format;

// ── Pretty console format ──────────────────────────────────────────────────
const consoleFormat = printf(({ level, message, timestamp, stack, ...meta }) => {
  const metaStr = Object.keys(meta).length ? `\n  ${JSON.stringify(meta, null, 2)}` : '';
  return `${timestamp} [${level}] ${stack || message}${metaStr}`;
});

// ── File transport (rotating daily) ───────────────────────────────────────
const fileTransport = new transports.DailyRotateFile({
  filename: path.join(process.env.LOG_DIR || './logs', 'imaginario-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '14d',
  format: combine(timestamp(), errors({ stack: true }), json()),
  zippedArchive: true,
});

const errorTransport = new transports.DailyRotateFile({
  filename: path.join(process.env.LOG_DIR || './logs', 'error-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  level: 'error',
  maxFiles: '30d',
  format: combine(timestamp(), errors({ stack: true }), json()),
  zippedArchive: true,
});

// ── Logger instance ────────────────────────────────────────────────────────
const logger = createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(errors({ stack: true }), timestamp({ format: 'YYYY-MM-DD HH:mm:ss' })),
  transports: [
    new transports.Console({
      format: combine(colorize(), consoleFormat),
    }),
    fileTransport,
    errorTransport,
  ],
  exitOnError: false,
});

// ── Context-aware child loggers ────────────────────────────────────────────
logger.forService = (service) => logger.child({ service });

module.exports = logger;
