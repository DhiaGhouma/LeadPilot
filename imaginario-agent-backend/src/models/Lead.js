// ─────────────────────────────────────────────────────────────────────────────
// src/models/Lead.js
// Imaginario — Lead schema with AI analysis metadata
// ─────────────────────────────────────────────────────────────────────────────

const mongoose = require('mongoose');

// ── Analysis sub-schema ────────────────────────────────────────────────────
const AnalysisSchema = new mongoose.Schema(
  {
    intent: {
      type: String,
      enum: ['buy', 'explore', 'unknown'],
      default: 'unknown',
    },
    score: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    classification: {
      type: String,
      enum: ['hot', 'warm', 'cold'],
      default: 'cold',
    },
    tags: [{ type: String }],
    tone: {
      type: String,
      enum: ['formal', 'casual', 'persuasive'],
      default: 'casual',
    },
    approach: {
      type: String,
      enum: ['direct_pitch', 'soft_intro', 'value_first'],
      default: 'soft_intro',
    },
    reasoning: { type: String }, // AI's reasoning for the score
  },
  { _id: false }
);

// ── Strategy sub-schema ────────────────────────────────────────────────────
const StrategySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ['send_immediately', 'delay', 'skip'],
      default: 'delay',
    },
    delayDays: { type: Number, default: 0 },
    maxFollowUps: { type: Number, default: 3 },
    currentFollowUp: { type: Number, default: 0 },
    nextFollowUpAt: { type: Date },
    skipReason: { type: String },
  },
  { _id: false }
);

// ── Main Lead schema ───────────────────────────────────────────────────────
const LeadSchema = new mongoose.Schema(
  {
    // Core identity
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email format'],
      index: true,
    },
    name: { type: String, trim: true },
    company: { type: String, trim: true },

    // Inbound context (if they messaged first)
    initialMessage: { type: String },
    tags: [{ type: String, index: true }],

    // Lifecycle
    status: {
      type: String,
      enum: ['new', 'analyzed', 'contacted', 'replied', 'converted', 'closed', 'unsubscribed'],
      default: 'new',
      index: true,
    },

    // AI intelligence
    analysis: { type: AnalysisSchema, default: () => ({}) },
    strategy: { type: StrategySchema, default: () => ({}) },

    // Flags
    hasReplied: { type: Boolean, default: false },
    isUnsubscribed: { type: Boolean, default: false },
    replyClassification: {
      type: String,
      enum: ['interested', 'not_interested', 'asking_question', null],
      default: null,
    },

    // Timestamps for tracking
    contactedAt: { type: Date },
    lastInteractionAt: { type: Date },
    convertedAt: { type: Date },

    // Source tracking
    source: { type: String, default: 'api' }, // api | bulk_import | webhook
    externalId: { type: String }, // ID from source system
  },
  {
    timestamps: true, // adds createdAt, updatedAt
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ── Virtuals ───────────────────────────────────────────────────────────────
LeadSchema.virtual('displayName').get(function () {
  return this.name || this.email.split('@')[0];
});

LeadSchema.virtual('isEngageable').get(function () {
  return (
    !this.isUnsubscribed &&
    this.status !== 'closed' &&
    this.status !== 'converted' &&
    this.strategy?.action !== 'skip'
  );
});

// ── Indexes ────────────────────────────────────────────────────────────────
LeadSchema.index({ status: 1, 'strategy.nextFollowUpAt': 1 });
LeadSchema.index({ createdAt: -1 });
LeadSchema.index({ 'analysis.classification': 1 });

module.exports = mongoose.model('Lead', LeadSchema);
