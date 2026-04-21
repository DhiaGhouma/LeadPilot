// ─────────────────────────────────────────────────────────────────────────────
// src/config/database.js
// Imaginario — MongoDB connection with retry logic and connection pooling
// ─────────────────────────────────────────────────────────────────────────────

const mongoose = require('mongoose');
const logger = require('./logger').forService('database');

const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 3000;

const MONGO_OPTIONS = {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
};

// ── Connection with exponential backoff ────────────────────────────────────
async function connectWithRetry(retries = 0) {
  try {
    await mongoose.connect(process.env.MONGODB_URI, MONGO_OPTIONS);
    logger.info('✅ MongoDB connected successfully', {
      host: mongoose.connection.host,
      db: mongoose.connection.name,
    });
  } catch (error) {
    if (retries < MAX_RETRIES) {
      const delay = RETRY_DELAY_MS * Math.pow(2, retries);
      logger.warn(`MongoDB connection failed. Retrying in ${delay}ms... (${retries + 1}/${MAX_RETRIES})`, {
        error: error.message,
      });
      await new Promise((res) => setTimeout(res, delay));
      return connectWithRetry(retries + 1);
    }
    logger.error('❌ MongoDB connection exhausted all retries', { error: error.message });
    process.exit(1);
  }
}

// ── Connection event listeners ─────────────────────────────────────────────
mongoose.connection.on('disconnected', () => {
  logger.warn('MongoDB disconnected. Attempting reconnect...');
});

mongoose.connection.on('reconnected', () => {
  logger.info('MongoDB reconnected');
});

mongoose.connection.on('error', (err) => {
  logger.error('MongoDB connection error', { error: err.message });
});

module.exports = { connectWithRetry };
