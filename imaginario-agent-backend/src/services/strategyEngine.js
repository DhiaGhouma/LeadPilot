// ─────────────────────────────────────────────────────────────────────────────
// src/services/strategyEngine.js
// Imaginario — Strategy Engine
// Orchestrates analysis → strategy → message generation for each lead
// ─────────────────────────────────────────────────────────────────────────────

const logger = require('../config/logger').forService('strategyEngine');
const aiService = require('./aiService');
const Lead = require('../models/Lead');
const Interaction = require('../models/Interaction');
const automationEngine = require('./automationEngine');

// ─────────────────────────────────────────────────────────────────────────────
// processNewLead — Full pipeline: analyze → strategize → act
// ─────────────────────────────────────────────────────────────────────────────
async function processNewLead(lead) {
  logger.info('Processing new lead through strategy engine', {
    leadId: lead._id,
    email: lead.email,
  });

  try {
    // ── Step 1: AI Analysis ─────────────────────────────────────────────────
    const { analysis, meta: analysisMeta } = await aiService.analyzeLead(lead);
    logger.info('Lead analyzed', {
      leadId: lead._id,
      score: analysis.score,
      classification: analysis.classification,
      intent: analysis.intent,
    });

    // ── Step 2: Strategy Decision ───────────────────────────────────────────
    const { strategy, meta: strategyMeta } = await aiService.decideStrategy(lead, analysis);
    logger.info('Strategy decided', {
      leadId: lead._id,
      action: strategy.action,
      delayDays: strategy.delayDays,
    });

    // ── Step 3: Compute next follow-up date ─────────────────────────────────
    const nextFollowUpAt = computeNextFollowUpDate(strategy.delayDays);

    // ── Step 4: Persist analysis + strategy to lead ─────────────────────────
    const updatedLead = await Lead.findByIdAndUpdate(
      lead._id,
      {
        $set: {
          analysis,
          strategy: {
            ...strategy,
            currentFollowUp: 0,
            nextFollowUpAt: strategy.action !== 'skip' ? nextFollowUpAt : null,
          },
          status: strategy.action === 'skip' ? 'closed' : 'analyzed',
        },
      },
      { new: true }
    );

    // ── Step 5: Act on strategy ─────────────────────────────────────────────
    if (strategy.action === 'skip') {
      logger.info('Lead skipped', { leadId: lead._id, reason: strategy.skipReason });
      return { lead: updatedLead, action: 'skipped', reason: strategy.skipReason };
    }

    if (strategy.action === 'send_immediately') {
      // Generate and "send" immediately
      const result = await sendInitialOutreach(updatedLead, analysis);
      return { lead: result.lead, action: 'sent_immediately', interaction: result.interaction };
    }

    if (strategy.action === 'delay') {
      // Schedule for later
      automationEngine.scheduleFollowUp(updatedLead._id, strategy.delayDays, 0);
      logger.info('Lead scheduled for delayed outreach', {
        leadId: lead._id,
        delayDays: strategy.delayDays,
        sendAt: nextFollowUpAt,
      });
      return { lead: updatedLead, action: 'scheduled', scheduledFor: nextFollowUpAt };
    }
  } catch (error) {
    logger.error('Strategy engine failed for lead', {
      leadId: lead._id,
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// sendInitialOutreach — Generate and record the first email
// ─────────────────────────────────────────────────────────────────────────────
async function sendInitialOutreach(lead, analysis) {
  const { email, meta } = await aiService.generateInitialEmail(lead, analysis);

  const interaction = await Interaction.create({
    leadId: lead._id,
    type: 'outbound',
    subtype: 'initial_email',
    subject: email.subject,
    message: email.body,
    status: 'sent', // In production: integrate with email provider
    sentAt: new Date(),
    aiMetadata: {
      model: meta.model,
      promptTokens: meta.promptTokens,
      completionTokens: meta.completionTokens,
      latencyMs: meta.latencyMs,
      promptVersion: meta.promptVersion,
      generationType: 'initial_email',
    },
  });

  const updatedLead = await Lead.findByIdAndUpdate(
    lead._id,
    {
      $set: {
        status: 'contacted',
        contactedAt: new Date(),
        lastInteractionAt: new Date(),
        'strategy.currentFollowUp': 0,
        'strategy.nextFollowUpAt': computeNextFollowUpDate(
          getFollowUpDelay(lead.analysis?.classification || analysis.classification)
        ),
      },
    },
    { new: true }
  );

  // Schedule first follow-up
  if ((lead.strategy?.maxFollowUps || analysis.maxFollowUps || 2) > 0) {
    const delay = getFollowUpDelay(analysis.classification);
    automationEngine.scheduleFollowUp(lead._id, delay, 1);
  }

  logger.info('Initial email sent', {
    leadId: lead._id,
    interactionId: interaction._id,
    subject: email.subject,
  });

  return { lead: updatedLead, interaction };
}

// ─────────────────────────────────────────────────────────────────────────────
// sendFollowUp — Generate and record follow-up email
// ─────────────────────────────────────────────────────────────────────────────
async function sendFollowUp(leadId, stepNumber) {
  const lead = await Lead.findById(leadId);

  if (!lead) {
    logger.warn('Follow-up aborted: lead not found', { leadId, stepNumber });
    return;
  }

  // ── Guard conditions ────────────────────────────────────────────────────
  if (lead.hasReplied) {
    logger.info('Follow-up aborted: lead has already replied', { leadId, stepNumber });
    return;
  }

  if (lead.isUnsubscribed || lead.status === 'closed' || lead.status === 'converted') {
    logger.info('Follow-up aborted: lead is closed/converted/unsubscribed', { leadId, stepNumber });
    return;
  }

  const maxFollowUps = lead.strategy?.maxFollowUps || 2;
  if (stepNumber > maxFollowUps) {
    logger.info('Follow-up aborted: max follow-ups reached', { leadId, stepNumber, maxFollowUps });
    await Lead.findByIdAndUpdate(leadId, { $set: { status: 'closed' } });
    return;
  }

  // ── Get previous messages for context ──────────────────────────────────
  const previousMessages = await Interaction.find({
    leadId,
    type: 'outbound',
  })
    .sort({ createdAt: -1 })
    .limit(3)
    .lean();

  const { email, meta } = await aiService.generateFollowUp(
    lead,
    lead.analysis,
    stepNumber,
    previousMessages
  );

  const interaction = await Interaction.create({
    leadId,
    type: 'outbound',
    subtype: 'follow_up',
    subject: email.subject,
    message: email.body,
    status: 'sent',
    sentAt: new Date(),
    aiMetadata: {
      model: meta.model,
      promptTokens: meta.promptTokens,
      completionTokens: meta.completionTokens,
      latencyMs: meta.latencyMs,
      promptVersion: meta.promptVersion,
      generationType: 'follow_up',
      followUpStep: stepNumber,
    },
  });

  // ── Schedule next follow-up ─────────────────────────────────────────────
  const nextStep = stepNumber + 1;
  if (nextStep <= maxFollowUps) {
    const delay = getFollowUpDelay(lead.analysis?.classification);
    automationEngine.scheduleFollowUp(leadId, delay, nextStep);
    await Lead.findByIdAndUpdate(leadId, {
      $set: {
        'strategy.currentFollowUp': stepNumber,
        'strategy.nextFollowUpAt': computeNextFollowUpDate(delay),
        lastInteractionAt: new Date(),
      },
    });
  } else {
    await Lead.findByIdAndUpdate(leadId, {
      $set: {
        'strategy.currentFollowUp': stepNumber,
        'strategy.nextFollowUpAt': null,
        lastInteractionAt: new Date(),
      },
    });
  }

  logger.info('Follow-up email sent', {
    leadId,
    step: stepNumber,
    interactionId: interaction._id,
    subject: email.subject,
  });

  return { interaction };
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function computeNextFollowUpDate(delayDays) {
  const date = new Date();
  date.setDate(date.getDate() + (delayDays || 0));
  return date;
}

function getFollowUpDelay(classification) {
  const delays = { hot: 2, warm: 3, cold: 5 };
  return delays[classification] || parseInt(process.env.FOLLOWUP_DELAY_DAYS) || 3;
}

module.exports = { processNewLead, sendInitialOutreach, sendFollowUp };
