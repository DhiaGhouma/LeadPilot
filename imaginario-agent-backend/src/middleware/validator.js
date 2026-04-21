// ─────────────────────────────────────────────────────────────────────────────
// src/middleware/validator.js
// Imaginario — Request Validation Middleware using express-validator
// ─────────────────────────────────────────────────────────────────────────────

const { body, param, query, validationResult } = require('express-validator');

// ── Handle validation results ──────────────────────────────────────────────
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }
  next();
}

// ── Lead creation rules ────────────────────────────────────────────────────
const createLeadRules = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Must be a valid email address')
    .normalizeEmail(),
  body('name')
    .optional()
    .trim()
    .isLength({ max: 100 }).withMessage('Name must be under 100 characters'),
  body('company')
    .optional()
    .trim()
    .isLength({ max: 200 }).withMessage('Company must be under 200 characters'),
  body('message')
    .optional()
    .trim()
    .isLength({ max: 2000 }).withMessage('Message must be under 2000 characters'),
  body('tags')
    .optional()
    .isArray().withMessage('Tags must be an array')
    .custom((tags) => tags.every((t) => typeof t === 'string')).withMessage('Tags must be strings'),
  body('source')
    .optional()
    .isIn(['api', 'bulk_import', 'webhook']).withMessage('Invalid source'),
];

// ── Bulk import rules ──────────────────────────────────────────────────────
const bulkCreateRules = [
  body('leads')
    .isArray({ min: 1, max: 100 }).withMessage('leads must be an array with 1–100 items'),
  body('leads.*.email')
    .trim()
    .notEmpty().withMessage('Each lead must have an email')
    .isEmail().withMessage('Each lead email must be valid'),
  body('leads.*.name')
    .optional()
    .trim()
    .isLength({ max: 100 }),
  body('leads.*.company')
    .optional()
    .trim()
    .isLength({ max: 200 }),
];

// ── Reply rules ────────────────────────────────────────────────────────────
const replyRules = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Must be a valid email address')
    .normalizeEmail(),
  body('message')
    .trim()
    .notEmpty().withMessage('Reply message is required')
    .isLength({ min: 1, max: 5000 }).withMessage('Message must be between 1 and 5000 characters'),
];

// ── Get leads query rules ──────────────────────────────────────────────────
const getLeadsRules = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be 1–100'),
  query('status')
    .optional()
    .isIn(['new', 'analyzed', 'contacted', 'replied', 'converted', 'closed', 'unsubscribed'])
    .withMessage('Invalid status'),
  query('classification')
    .optional()
    .isIn(['hot', 'warm', 'cold'])
    .withMessage('Invalid classification'),
  query('sortBy')
    .optional()
    .isIn(['createdAt', 'updatedAt', 'analysis.score', 'lastInteractionAt'])
    .withMessage('Invalid sortBy field'),
  query('sortOrder').optional().isIn(['asc', 'desc']).withMessage('sortOrder must be asc or desc'),
];

// ── MongoDB ID param ───────────────────────────────────────────────────────
const mongoIdRules = [
  param('id').isMongoId().withMessage('Invalid ID format'),
];

module.exports = {
  validate,
  createLeadRules,
  bulkCreateRules,
  replyRules,
  getLeadsRules,
  mongoIdRules,
};
