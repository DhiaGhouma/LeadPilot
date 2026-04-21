// ─────────────────────────────────────────────────────────────────────────────
// src/routes/n8n.js  ←  ADD THIS TO YOUR BACKEND
// Imaginario — n8n Integration Endpoints
// These endpoints are ONLY called by n8n (protected by shared secret)
// ─────────────────────────────────────────────────────────────────────────────

const router = require('express').Router();
const Lead = require('../models/Lead');
const Interaction = require('../models/Interaction');
const logger = require('../config/logger').forService('n8n-integration');

// ── Middleware: verify n8n shared secret ───────────────────────────────────
function verifyN8nSecret(req, res, next) {
  const secret = req.headers['x-n8n-secret'];
  if (!secret || secret !== process.env.N8N_BACKEND_SECRET) {
    logger.warn('Unauthorized n8n request blocked', {
      ip: req.ip,
      path: req.path,
      hasSecret: !!secret,
    });
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
  next();
}

router.use(verifyN8nSecret);

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/n8n/leads/update-status
// Called by n8n after sending an outreach email
// ─────────────────────────────────────────────────────────────────────────────
router.post('/leads/update-status', async (req, res) => {
  try {
    const { email, status, response, metadata } = req.body;

    if (!email || !status) {
      return res.status(400).json({ success: false, error: 'email and status are required' });
    }

    const lead = await Lead.findOne({ email: email.toLowerCase() });
    if (!lead) {
      logger.warn('n8n update-status: lead not found', { email });
      return res.status(404).json({ success: false, error: 'Lead not found' });
    }

    // Update lead status
    const validStatuses = ['contacted', 'replied', 'converted', 'closed', 'error'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, error: `Invalid status: ${status}` });
    }

    await Lead.findByIdAndUpdate(lead._id, {
      $set: {
        status,
        contactedAt: status === 'contacted' ? new Date() : lead.contactedAt,
        lastInteractionAt: new Date(),
      },
    });

    // Log the outbound interaction
    if (response && status === 'contacted') {
      await Interaction.create({
        leadId: lead._id,
        type: 'outbound',
        subtype: 'initial_email',
        subject: metadata?.subject || null,
        message: response,
        status: 'sent',
        sentAt: metadata?.sentAt ? new Date(metadata.sentAt) : new Date(),
        aiMetadata: {
          model: metadata?.aiModel || 'gpt-4o',
          generationType: 'initial_email',
          latencyMs: null,
          promptVersion: 'n8n-v1.0',
        },
      });
    }

    // Log error interactions too
    if (status === 'error' && metadata?.error) {
      await Interaction.create({
        leadId: lead._id,
        type: 'outbound',
        subtype: 'initial_email',
        message: `[n8n pipeline error] ${metadata.error}`,
        status: 'failed',
        failureReason: metadata.error,
        sentAt: new Date(),
      });
    }

    logger.info('n8n update-status: lead updated', {
      leadId: lead._id,
      email: lead.email,
      status,
      hasResponse: !!response,
    });

    return res.status(200).json({
      success: true,
      lead: { id: lead._id, email: lead.email, status },
    });
  } catch (error) {
    logger.error('n8n update-status error', { error: error.message });
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/n8n/trigger/fetch-leads
// Called by CRM frontend "Refresh" button → triggers n8n webhook
// ─────────────────────────────────────────────────────────────────────────────
router.post('/trigger/fetch-leads', async (req, res) => {
  try {
    const n8nWebhookUrl = process.env.N8N_FETCH_LEADS_URL; // e.g. https://n8n.host/webhook/fetch-leads
    if (!n8nWebhookUrl) {
      return res.status(503).json({ success: false, error: 'N8N_FETCH_LEADS_URL not configured' });
    }

    const payload = {
      since: req.body.since || null,
      label: req.body.label || 'INBOX',
      maxResults: req.body.maxResults || 50,
      triggeredBy: 'crm-frontend',
    };

    const response = await fetch(n8nWebhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-N8N-Secret': process.env.N8N_BACKEND_SECRET,
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json();
    return res.status(200).json({ success: true, n8nResult: result });
  } catch (error) {
    logger.error('trigger/fetch-leads error', { error: error.message });
    return res.status(500).json({ success: false, error: error.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/n8n/trigger/contact-leads
// Called by CRM when user selects leads and clicks "Contact"
// ─────────────────────────────────────────────────────────────────────────────
router.post('/trigger/contact-leads', async (req, res) => {
  try {
    const { leadIds } = req.body;

    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return res.status(400).json({ success: false, error: 'leadIds must be a non-empty array' });
    }

    const n8nWebhookUrl = process.env.N8N_CONTACT_LEADS_URL;
    if (!n8nWebhookUrl) {
      return res.status(503).json({ success: false, error: 'N8N_CONTACT_LEADS_URL not configured' });
    }

    // Fetch full lead data from DB (n8n needs analysis context for AI prompts)
    const leads = await Lead.find({
      _id: { $in: leadIds },
      status: { $in: ['new', 'analyzed'] },
      isUnsubscribed: false,
    })
      .select('email name company initialMessage analysis tags')
      .lean();

    if (leads.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No eligible leads to contact (must be new or analyzed, not unsubscribed)',
      });
    }

    logger.info('Triggering n8n contact-leads', { count: leads.length });

    const response = await fetch(n8nWebhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-N8N-Secret': process.env.N8N_BACKEND_SECRET,
      },
      body: JSON.stringify({
        leads,
        pipelineId: `crm_${Date.now()}`,
        triggeredBy: 'crm-frontend',
      }),
    });

    const result = await response.json();
    return res.status(200).json({ success: true, n8nResult: result, count: leads.length });
  } catch (error) {
    logger.error('trigger/contact-leads error', { error: error.message });
    return res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;

// ─────────────────────────────────────────────────────────────────────────────
// ADD TO src/app.js:
// const n8nRoutes = require('./routes/n8n');
// app.use('/api/n8n', n8nRoutes);
//
// ADD TO .env:
// N8N_BACKEND_SECRET=your_shared_secret_here
// N8N_FETCH_LEADS_URL=https://your-n8n.com/webhook/fetch-leads
// N8N_CONTACT_LEADS_URL=https://your-n8n.com/webhook/contact-leads
// ─────────────────────────────────────────────────────────────────────────────
