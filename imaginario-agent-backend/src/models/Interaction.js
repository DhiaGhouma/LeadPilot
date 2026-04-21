// ─────────────────────────────────────────────────────────────────────────────
// src/models/Interaction.js
// Imaginario — All inbound and outbound interactions with AI metadata
// ─────────────────────────────────────────────────────────────────────────────

const mongoose = require('mongoose');

// ── AI Metadata sub-schema ─────────────────────────────────────────────────
const AiMetadataSchema = new mongoose.Schema(
  {
    model: { type: String },
    promptTokens: { type: Number },
    completionTokens: { type: Number },
    latencyMs: { type: Number },
    promptVersion: { type: String },
    // For inbound analysis
    replyClassification: {
      type: String,
      enum: ['interested', 'not_interested', 'asking_question', null],
    },
    replyIntent: { type: String },
    // For outbound generation
    generationType: {
      type: String,
      enum: ['initial_email', 'follow_up', 'reply', null],
    },
    followUpStep: { type: Number },
  },
  { _id: false }
);

// ── Interaction schema ─────────────────────────────────────────────────────
const InteractionSchema = new mongoose.Schema(
  {
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      required: true,
      index: true,
    },

    // Direction and type
    type: {
      type: String,
      enum: ['outbound', 'inbound'],
      required: true,
    },
    subtype: {
      type: String,
      enum: ['initial_email', 'follow_up', 'reply', 'auto_reply'],
    },

    // Content
    subject: { type: String }, // Email subject line
    message: {
      type: String,
      required: true,
    },

    // Delivery state
    status: {
      type: String,
      enum: ['generated', 'scheduled', 'sent', 'delivered', 'failed', 'received'],
      default: 'generated',
    },
    scheduledFor: { type: Date },
    sentAt: { type: Date },
    failureReason: { type: String },

    // AI intelligence attached to this interaction
    aiMetadata: { type: AiMetadataSchema, default: () => ({}) },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
  }
);

// ── Indexes ────────────────────────────────────────────────────────────────
InteractionSchema.index({ leadId: 1, createdAt: -1 });
InteractionSchema.index({ status: 1, scheduledFor: 1 });
InteractionSchema.index({ type: 1, subtype: 1 });

module.exports = mongoose.model('Interaction', InteractionSchema);
