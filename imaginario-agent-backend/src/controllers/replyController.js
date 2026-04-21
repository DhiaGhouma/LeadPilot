// ─────────────────────────────────────────────────────────────────────────────
// src/controllers/replyController.js
// Imaginario — Reply Controller
// ─────────────────────────────────────────────────────────────────────────────

const logger = require('../config/logger').forService('replyController');
const replyHandler = require('../services/replyHandler');

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/reply — Simulate or receive an inbound reply
// ─────────────────────────────────────────────────────────────────────────────
async function handleReply(req, res) {
  try {
    const { email, message } = req.body;

    logger.info('Inbound reply received', { email });

    const result = await replyHandler.handleReply(email, message);

    if (!result.success) {
      return res.status(404).json({
        success: false,
        error: result.reason === 'lead_not_found' ? 'No lead found with this email' : result.reason,
      });
    }

    if (result.action === 'ignored_unsubscribed') {
      return res.status(200).json({
        success: true,
        message: 'Reply received but lead is unsubscribed — no action taken',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Reply processed successfully',
      result: {
        leadId: result.lead._id,
        leadStatus: result.lead.status,
        replyClassification: result.replyAnalysis.classification,
        sentiment: result.replyAnalysis.sentiment,
        suggestedAction: result.replyAnalysis.suggestedAction,
        keySignals: result.replyAnalysis.keySignals,
        generatedReply: result.generatedReply,
      },
    });
  } catch (error) {
    logger.error('handleReply controller error', { error: error.message, stack: error.stack });
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

module.exports = { handleReply };
