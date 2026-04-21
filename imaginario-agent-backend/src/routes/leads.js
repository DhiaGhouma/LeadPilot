// ─────────────────────────────────────────────────────────────────────────────
// src/routes/leads.js
// Imaginario — Lead Routes
// ─────────────────────────────────────────────────────────────────────────────

const router = require('express').Router();
const controller = require('../controllers/leadController');
const {
  validate,
  createLeadRules,
  bulkCreateRules,
  getLeadsRules,
  mongoIdRules,
} = require('../middleware/validator');

// ── Statistics (before :id route to avoid collision) ────────────────────────
router.get('/stats', controller.getStats);

// ── CRUD ────────────────────────────────────────────────────────────────────
router.post('/', createLeadRules, validate, controller.createLead);
router.post('/bulk', bulkCreateRules, validate, controller.bulkCreateLeads);
router.get('/', getLeadsRules, validate, controller.getLeads);
router.get('/:id', mongoIdRules, validate, controller.getLeadById);
router.delete('/:id', mongoIdRules, validate, controller.closeLead);

module.exports = router;
