// ─────────────────────────────────────────────────────────────────────────────
// src/services/replyHandler.js
// Imaginario — Reply Handler Service
// Processes inbound replies: analyze → classify → respond → update lead
// ─────────────────────────────────────────────────────────────────────────────

const logger = require('../config/logger').forService('replyHandler');
const aiService = require('./aiService');
const automationEngine = require('./automationEngine');
const Lead = require('../models/Lead');
const Interaction = require('../models/Interaction');

// ─────────────────────────────────────────────────────────────────────────────
// handleReply — Full inbound reply processing pipeline
// ─────────────────────────────────────────────────────────────────────────────
async function handleReply(email, replyMessage) {
  logger.info('Handling inbound reply', { email });

  // ── 1. Find lead ─────────────────────────────────────────────────────────
  const lead = await Lead.findOne({ email: email.toLowerCase() });
  if (!lead) {
    logger.warn('Reply received for unknown lead', { email });
    return { success: false, reason: 'lead_not_found' };
  }

  // ── 2. Check if already unsubscribed ─────────────────────────────────────
  if (lead.isUnsubscribed) {
    logger.info('Reply from unsubscribed lead — ignored', { leadId: lead._id });
    return { success: true, action: 'ignored_unsubscribed' };
  }

  // ── 3. Record inbound interaction ─────────────────────────────────────────
  const inboundInteraction = await Interaction.create({
    leadId: lead._id,
    type: 'inbound',
    subtype: 'reply',
    message: replyMessage,
    status: 'received',
    sentAt: new Date(),
  });

  // ── 4. Stop all pending follow-ups ────────────────────────────────────────
  automationEngine.cancelFollowUps(lead._id);

  // ── 5. Get conversation history ───────────────────────────────────────────
  const previousMessages = await Interaction.find({
    leadId: lead._id,
    type: 'outbound',
  })
    .sort({ createdAt: -1 })
    .limit(5)
    .lean();

  // ── 6. Analyze the reply ───────────────────────────────────────────────────
  const { replyAnalysis, meta: analysisMeta } = await aiService.analyzeReply(
    replyMessage,
    lead,
    previousMessages
  );

  logger.info('Reply analyzed', {
    leadId: lead._id,
    classification: replyAnalysis.classification,
    sentiment: replyAnalysis.sentiment,
    suggestedAction: replyAnalysis.suggestedAction,
  });

  // ── 7. Update inbound interaction with AI metadata ────────────────────────
  await Interaction.findByIdAndUpdate(inboundInteraction._id, {
    $set: {
      aiMetadata: {
        ...analysisMeta,
        replyClassification: replyAnalysis.classification,
        replyIntent: replyAnalysis.suggestedAction,
      },
    },
  });

  // ── 8. Determine lead status update ──────────────────────────────────────
  let newStatus = 'replied';
  let isUnsubscribed = false;

  if (replyAnalysis.classification === 'not_interested') {
    newStatus = 'closed';
  } else if (replyAnalysis.suggestedAction === 'unsubscribe') {
    newStatus = 'closed';
    isUnsubscribed = true;
  }

  // ── 9. Generate AI response ────────────────────────────────────────────────
  let autoReplyInteraction = null;

  if (!isUnsubscribed) {
    const { email: replyEmail, meta: replyMeta } = await aiService.generateReply(
      lead,
      replyMessage,
      replyAnalysis,
      lead.analysis
    );

    autoReplyInteraction = await Interaction.create({
      leadId: lead._id,
      type: 'outbound',
      subtype: 'auto_reply',
      subject: replyEmail.subject,
      message: replyEmail.body,
      status: 'sent', // In production: send via email provider
      sentAt: new Date(),
      aiMetadata: {
        model: replyMeta.model,
        promptTokens: replyMeta.promptTokens,
        completionTokens: replyMeta.completionTokens,
        latencyMs: replyMeta.latencyMs,
        promptVersion: replyMeta.promptVersion,
        generationType: 'reply',
      },
    });

    logger.info('Auto-reply generated and sent', {
      leadId: lead._id,
      subject: replyEmail.subject,
      interactionId: autoReplyInteraction._id,
    });
  }

  // ── 10. Update lead record ─────────────────────────────────────────────────
  const updatedLead = await Lead.findByIdAndUpdate(
    lead._id,
    {
      $set: {
        hasReplied: true,
        isUnsubscribed,
        status: newStatus,
        replyClassification: replyAnalysis.classification,
        lastInteractionAt: new Date(),
        'strategy.nextFollowUpAt': null, // No more follow-ups
      },
    },
    { new: true }
  );

  logger.info('Lead updated after reply', {
    leadId: lead._id,
    newStatus,
    isUnsubscribed,
    classification: replyAnalysis.classification,
  });

  return {
    success: true,
    lead: updatedLead,
    replyAnalysis,
    inboundInteraction,
    autoReplyInteraction,
    generatedReply: autoReplyInteraction
      ? {
          subject: autoReplyInteraction.subject,
          body: autoReplyInteraction.message,
        }
      : null,
  };
}

module.exports = { handleReply };
