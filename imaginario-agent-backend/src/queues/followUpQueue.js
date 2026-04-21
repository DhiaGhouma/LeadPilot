// ─────────────────────────────────────────────────────────────────────────────
// src/queues/followUpQueue.js
// Imaginario — Follow-up Job Queue
// In-memory queue (use BullMQ + Redis in production)
// ─────────────────────────────────────────────────────────────────────────────

const logger = require('../config/logger').forService('followUpQueue');

class FollowUpQueue {
  constructor() {
    this.jobs = new Map(); // jobId → { leadId, stepNumber, timer, scheduledFor }
    this.processedCount = 0;
    this.failedCount = 0;
  }

  // ── Schedule a follow-up job ─────────────────────────────────────────────
  schedule(leadId, delayDays, stepNumber, processFn) {
    const jobId = `${leadId}_step_${stepNumber}_${Date.now()}`;

    // Cancel any existing job for this lead+step
    this.cancel(leadId, stepNumber);

    // In development: use seconds; in production: use days
    const isDev = process.env.NODE_ENV === 'development';
    const delayMs = isDev
      ? delayDays * 10 * 1000 // 10 seconds per "day" in dev
      : delayDays * 24 * 60 * 60 * 1000; // Real days in prod

    const scheduledFor = new Date(Date.now() + delayMs);

    const timer = setTimeout(async () => {
      logger.info('Executing follow-up job', { jobId, leadId: leadId.toString(), stepNumber });
      try {
        await processFn(leadId, stepNumber);
        this.processedCount++;
        this.jobs.delete(jobId);
        logger.info('Follow-up job completed', { jobId, processedCount: this.processedCount });
      } catch (error) {
        this.failedCount++;
        logger.error('Follow-up job failed', {
          jobId,
          leadId: leadId.toString(),
          stepNumber,
          error: error.message,
        });
      }
    }, delayMs);

    // Store job reference for cancellation
    this.jobs.set(jobId, {
      leadId: leadId.toString(),
      stepNumber,
      timer,
      scheduledFor,
      createdAt: new Date(),
    });

    logger.info('Follow-up job scheduled', {
      jobId,
      leadId: leadId.toString(),
      stepNumber,
      delayDays,
      scheduledFor,
      delayMs,
    });

    return jobId;
  }

  // ── Cancel jobs for a specific lead ─────────────────────────────────────
  cancel(leadId, stepNumber = null) {
    const leadIdStr = leadId.toString();
    let cancelCount = 0;

    for (const [jobId, job] of this.jobs.entries()) {
      if (job.leadId === leadIdStr) {
        if (stepNumber === null || job.stepNumber === stepNumber) {
          clearTimeout(job.timer);
          this.jobs.delete(jobId);
          cancelCount++;
          logger.info('Follow-up job cancelled', { jobId, leadId: leadIdStr });
        }
      }
    }

    return cancelCount;
  }

  // ── Cancel ALL jobs for a lead (e.g., on reply) ──────────────────────────
  cancelAll(leadId) {
    return this.cancel(leadId, null);
  }

  // ── Get queue stats ──────────────────────────────────────────────────────
  getStats() {
    return {
      pendingJobs: this.jobs.size,
      processedCount: this.processedCount,
      failedCount: this.failedCount,
      jobs: Array.from(this.jobs.values()).map((j) => ({
        leadId: j.leadId,
        stepNumber: j.stepNumber,
        scheduledFor: j.scheduledFor,
      })),
    };
  }
}

// Singleton instance
const queue = new FollowUpQueue();

module.exports = queue;
