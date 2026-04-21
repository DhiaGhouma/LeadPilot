// ─────────────────────────────────────────────────────────────────────────────
// src/services/automationEngine.js
// Imaginario — Automation Engine
// Bridges the strategy engine with the follow-up queue
// ─────────────────────────────────────────────────────────────────────────────

const logger = require('../config/logger').forService('automationEngine');
const queue = require('../queues/followUpQueue');

// Lazy-load to avoid circular dependency (strategyEngine ↔ automationEngine)
function getStrategyEngine() {
  return require('./strategyEngine');
}

// ── Schedule a follow-up ──────────────────────────────────────────────────
function scheduleFollowUp(leadId, delayDays, stepNumber) {
  return queue.schedule(leadId, delayDays, stepNumber, async (id, step) => {
    const { sendFollowUp } = getStrategyEngine();
    await sendFollowUp(id, step);
  });
}

// ── Cancel all pending follow-ups for a lead ──────────────────────────────
function cancelFollowUps(leadId) {
  const count = queue.cancelAll(leadId);
  if (count > 0) {
    logger.info('Cancelled pending follow-ups', { leadId: leadId.toString(), count });
  }
  return count;
}

// ── Get queue statistics ──────────────────────────────────────────────────
function getQueueStats() {
  return queue.getStats();
}

module.exports = { scheduleFollowUp, cancelFollowUps, getQueueStats };
