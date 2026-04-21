// ─────────────────────────────────────────────────────────────────────────────
// src/routes/replies.js
// Imaginario — Reply Routes
// ─────────────────────────────────────────────────────────────────────────────

const router = require('express').Router();
const controller = require('../controllers/replyController');
const { validate, replyRules } = require('../middleware/validator');

router.post('/', replyRules, validate, controller.handleReply);

module.exports = router;
