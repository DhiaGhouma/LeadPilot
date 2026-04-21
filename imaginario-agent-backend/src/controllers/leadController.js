// ─────────────────────────────────────────────────────────────────────────────
// src/controllers/leadController.js
// Imaginario — Lead Controller
// ─────────────────────────────────────────────────────────────────────────────

const logger = require('../config/logger').forService('leadController');
const Lead = require('../models/Lead');
const Interaction = require('../models/Interaction');
const strategyEngine = require('../services/strategyEngine');
const automationEngine = require('../services/automationEngine');

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/leads — Ingest a single lead
// ─────────────────────────────────────────────────────────────────────────────
async function createLead(req, res) {
  try {
    const { email, name, company, message, tags, source, externalId } = req.body;

    // Check if lead already exists
    const existing = await Lead.findOne({ email: email.toLowerCase() });
    if (existing) {
      logger.info('Duplicate lead ingestion attempt', { email });
      return res.status(409).json({
        success: false,
        error: 'Lead already exists',
        leadId: existing._id,
        status: existing.status,
      });
    }

    // Create lead
    const lead = await Lead.create({
      email: email.toLowerCase(),
      name: name || null,
      company: company || null,
      initialMessage: message || null,
      tags: tags || [],
      source: source || 'api',
      externalId: externalId || null,
    });

    logger.info('New lead ingested', { leadId: lead._id, email: lead.email });

    // Trigger async pipeline (don't block response)
    strategyEngine.processNewLead(lead).catch((err) => {
      logger.error('Background pipeline failed for lead', {
        leadId: lead._id,
        error: err.message,
      });
    });

    return res.status(201).json({
      success: true,
      message: 'Lead ingested and processing started',
      lead: {
        id: lead._id,
        email: lead.email,
        name: lead.name,
        company: lead.company,
        status: lead.status,
        createdAt: lead.createdAt,
      },
    });
  } catch (error) {
    logger.error('createLead error', { error: error.message });
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/leads/bulk — Ingest multiple leads at once
// ─────────────────────────────────────────────────────────────────────────────
async function bulkCreateLeads(req, res) {
  try {
    const { leads } = req.body;

    if (!Array.isArray(leads) || leads.length === 0) {
      return res.status(400).json({ success: false, error: 'leads must be a non-empty array' });
    }

    if (leads.length > 100) {
      return res.status(400).json({ success: false, error: 'Maximum 100 leads per bulk import' });
    }

    const results = { created: [], skipped: [], failed: [] };

    for (const leadData of leads) {
      if (!leadData.email) {
        results.failed.push({ data: leadData, reason: 'missing_email' });
        continue;
      }

      try {
        const existing = await Lead.findOne({ email: leadData.email.toLowerCase() });
        if (existing) {
          results.skipped.push({ email: leadData.email, reason: 'duplicate' });
          continue;
        }

        const lead = await Lead.create({
          email: leadData.email.toLowerCase(),
          name: leadData.name || null,
          company: leadData.company || null,
          initialMessage: leadData.message || null,
          tags: leadData.tags || [],
          source: 'bulk_import',
        });

        results.created.push({ id: lead._id, email: lead.email });

        // Stagger processing to avoid hammering the AI API
        setTimeout(() => {
          strategyEngine.processNewLead(lead).catch((err) => {
            logger.error('Bulk pipeline failed', { leadId: lead._id, error: err.message });
          });
        }, results.created.length * 500); // 500ms stagger per lead
      } catch (err) {
        results.failed.push({ email: leadData.email, reason: err.message });
      }
    }

    logger.info('Bulk import completed', {
      created: results.created.length,
      skipped: results.skipped.length,
      failed: results.failed.length,
    });

    return res.status(200).json({
      success: true,
      summary: {
        total: leads.length,
        created: results.created.length,
        skipped: results.skipped.length,
        failed: results.failed.length,
      },
      results,
    });
  } catch (error) {
    logger.error('bulkCreateLeads error', { error: error.message });
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/leads — Paginated list with filters
// ─────────────────────────────────────────────────────────────────────────────
async function getLeads(req, res) {
  try {
    const {
      page = 1,
      limit = 20,
      status,
      classification,
      tag,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = req.query;

    const filter = {};
    if (status) filter.status = status;
    if (classification) filter['analysis.classification'] = classification;
    if (tag) filter.tags = tag;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const [leads, total] = await Promise.all([
      Lead.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(parseInt(limit))
        .select('-__v')
        .lean(),
      Lead.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
      leads,
    });
  } catch (error) {
    logger.error('getLeads error', { error: error.message });
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/leads/:id — Single lead with interaction history
// ─────────────────────────────────────────────────────────────────────────────
async function getLeadById(req, res) {
  try {
    const lead = await Lead.findById(req.params.id).select('-__v').lean();

    if (!lead) {
      return res.status(404).json({ success: false, error: 'Lead not found' });
    }

    const interactions = await Interaction.find({ leadId: lead._id })
      .sort({ createdAt: -1 })
      .select('-__v')
      .lean();

    return res.status(200).json({ success: true, lead, interactions });
  } catch (error) {
    logger.error('getLeadById error', { error: error.message });
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/leads/:id — Close/remove a lead
// ─────────────────────────────────────────────────────────────────────────────
async function closeLead(req, res) {
  try {
    const lead = await Lead.findByIdAndUpdate(
      req.params.id,
      { $set: { status: 'closed', isUnsubscribed: true } },
      { new: true }
    );

    if (!lead) {
      return res.status(404).json({ success: false, error: 'Lead not found' });
    }

    // Cancel all pending follow-ups
    automationEngine.cancelFollowUps(lead._id);

    return res.status(200).json({ success: true, message: 'Lead closed', leadId: lead._id });
  } catch (error) {
    logger.error('closeLead error', { error: error.message });
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/leads/stats — Dashboard statistics
// ─────────────────────────────────────────────────────────────────────────────
async function getStats(req, res) {
  try {
    const [statusCounts, classificationCounts, queueStats] = await Promise.all([
      Lead.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Lead.aggregate([
        { $match: { 'analysis.classification': { $exists: true } } },
        { $group: { _id: '$analysis.classification', count: { $sum: 1 } } },
      ]),
      Promise.resolve(automationEngine.getQueueStats()),
    ]);

    const totalLeads = await Lead.countDocuments();
    const repliedLeads = await Lead.countDocuments({ hasReplied: true });
    const convertedLeads = await Lead.countDocuments({ status: 'converted' });

    return res.status(200).json({
      success: true,
      stats: {
        totalLeads,
        replyRate: totalLeads > 0 ? ((repliedLeads / totalLeads) * 100).toFixed(1) + '%' : '0%',
        conversionRate:
          totalLeads > 0 ? ((convertedLeads / totalLeads) * 100).toFixed(1) + '%' : '0%',
        byStatus: statusCounts.reduce((acc, { _id, count }) => ({ ...acc, [_id]: count }), {}),
        byClassification: classificationCounts.reduce(
          (acc, { _id, count }) => ({ ...acc, [_id]: count }),
          {}
        ),
        queue: queueStats,
      },
    });
  } catch (error) {
    logger.error('getStats error', { error: error.message });
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
}

module.exports = { createLead, bulkCreateLeads, getLeads, getLeadById, closeLead, getStats };
