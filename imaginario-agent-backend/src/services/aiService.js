// ─────────────────────────────────────────────────────────────────────────────
// src/services/aiService.js
// Imaginario — AI Service Layer
// Wraps all OpenRouter API calls with retry logic, parsing, and fallbacks
// ─────────────────────────────────────────────────────────────────────────────

const OpenAI = require('openai');
const logger = require('../config/logger').forService('aiService');
const prompts = require('../prompts');

const MODEL = 'anthropic/claude-3.5-sonnet:beta'; // Default OpenRouter model
const MAX_TOKENS = 1024;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

const client = new OpenAI({
  baseURL: 'https://openrouter.ai/api/v1',
  apiKey: process.env.OPENROUTER_API_key,
  defaultHeaders: {
    'HTTP-Referer': 'https://imaginario.ai', // Optional, for OpenRouter rankings
    'X-Title': 'Imaginario AI Agent', // Optional
  },
});

// ─────────────────────────────────────────────────────────────────────────────
// Core: Call OpenRouter with retry + structured JSON parsing
// ─────────────────────────────────────────────────────────────────────────────
async function callOpenRouter(promptConfig, context = {}) {
  const startTime = Date.now();

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await client.chat.completions.create({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        messages: [
          { role: 'system', content: promptConfig.system },
          { role: 'user', content: promptConfig.user }
        ],
        response_format: { type: 'json_object' } // OpenRouter supports this for many models
      });

      const latencyMs = Date.now() - startTime;
      const rawText = response.choices[0]?.message?.content || '';

      // Strip any accidental markdown fences (though json_object mode helps)
      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      const parsed = JSON.parse(cleaned);

      logger.debug('OpenRouter API call successful', {
        ...context,
        latencyMs,
        inputTokens: response.usage?.prompt_tokens,
        outputTokens: response.usage?.completion_tokens,
        attempt,
      });

      return {
        data: parsed,
        meta: {
          model: MODEL,
          promptTokens: response.usage?.prompt_tokens,
          completionTokens: response.usage?.completion_tokens,
          latencyMs,
          promptVersion: promptConfig.version,
        },
      };
    } catch (error) {
      const isLastAttempt = attempt === MAX_RETRIES;
      const isJsonError = error instanceof SyntaxError;

      logger.warn(`OpenRouter API attempt ${attempt}/${MAX_RETRIES} failed`, {
        ...context,
        error: error.message,
        type: isJsonError ? 'json_parse_error' : 'api_error',
      });

      if (isLastAttempt) {
        throw new Error(`AI service failed after ${MAX_RETRIES} attempts: ${error.message}`);
      }

      await new Promise((res) => setTimeout(res, RETRY_DELAY_MS * attempt));
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. analyzeLead — Score and classify a lead
// ─────────────────────────────────────────────────────────────────────────────
async function analyzeLead(lead) {
  logger.info('Analyzing lead', { leadId: lead._id, email: lead.email });

  try {
    const prompt = prompts.buildLeadAnalysisPrompt(lead);
    const result = await callOpenRouter(prompt, { operation: 'analyzeLead', leadId: lead._id });

    // Validate required fields
    const { intent, score, classification, tags, tone, approach, reasoning } = result.data;

    if (!intent || score === undefined || !classification) {
      throw new Error('Incomplete analysis response from AI');
    }

    return {
      analysis: {
        intent,
        score: Math.max(0, Math.min(100, parseInt(score))),
        classification,
        tags: Array.isArray(tags) ? tags : [],
        tone: tone || 'casual',
        approach: approach || 'soft_intro',
        reasoning: reasoning || '',
      },
      meta: result.meta,
    };
  } catch (error) {
    logger.error('analyzeLead failed — using fallback', { leadId: lead._id, error: error.message });
    return {
      analysis: getFallbackAnalysis(lead),
      meta: { fallback: true },
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. decideStrategy — Determine outreach strategy from analysis
// ─────────────────────────────────────────────────────────────────────────────
async function decideStrategy(lead, analysis) {
  logger.info('Deciding strategy', { leadId: lead._id, classification: analysis.classification });

  try {
    const prompt = prompts.buildStrategyPrompt(lead, analysis);
    const result = await callOpenRouter(prompt, { operation: 'decideStrategy', leadId: lead._id });

    const { action, delayDays, maxFollowUps, skipReason } = result.data;

    return {
      strategy: {
        action: action || 'delay',
        delayDays: Math.max(0, Math.min(7, parseInt(delayDays) || 0)),
        maxFollowUps: Math.max(0, Math.min(3, parseInt(maxFollowUps) || 2)),
        skipReason: skipReason || null,
      },
      meta: result.meta,
    };
  } catch (error) {
    logger.error('decideStrategy failed — using fallback', { leadId: lead._id, error: error.message });
    return {
      strategy: getFallbackStrategy(analysis),
      meta: { fallback: true },
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. generateInitialEmail — First outreach message
// ─────────────────────────────────────────────────────────────────────────────
async function generateInitialEmail(lead, analysis) {
  logger.info('Generating initial email', { leadId: lead._id });

  try {
    const prompt = prompts.buildInitialEmailPrompt(lead, analysis);
    const result = await callOpenRouter(prompt, { operation: 'generateInitialEmail', leadId: lead._id });

    const { subject, body, previewText } = result.data;

    if (!subject || !body) {
      throw new Error('Incomplete email from AI');
    }

    return {
      email: { subject, body, previewText: previewText || '' },
      meta: { ...result.meta, generationType: 'initial_email' },
    };
  } catch (error) {
    logger.error('generateInitialEmail failed — using fallback', { leadId: lead._id, error: error.message });
    return {
      email: getFallbackInitialEmail(lead),
      meta: { fallback: true, generationType: 'initial_email' },
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. generateFollowUp — Subsequent follow-up messages
// ─────────────────────────────────────────────────────────────────────────────
async function generateFollowUp(lead, analysis, stepNumber, previousMessages) {
  logger.info('Generating follow-up', { leadId: lead._id, step: stepNumber });

  try {
    const prompt = prompts.buildFollowUpPrompt(lead, analysis, stepNumber, previousMessages);
    const result = await callOpenRouter(prompt, { operation: 'generateFollowUp', leadId: lead._id, stepNumber });

    const { subject, body, previewText } = result.data;

    if (!subject || !body) {
      throw new Error('Incomplete follow-up from AI');
    }

    return {
      email: { subject, body, previewText: previewText || '' },
      meta: { ...result.meta, generationType: 'follow_up', followUpStep: stepNumber },
    };
  } catch (error) {
    logger.error('generateFollowUp failed — using fallback', { leadId: lead._id, error: error.message });
    return {
      email: getFallbackFollowUp(lead, stepNumber),
      meta: { fallback: true, generationType: 'follow_up', followUpStep: stepNumber },
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. analyzeReply — Classify an inbound reply
// ─────────────────────────────────────────────────────────────────────────────
async function analyzeReply(replyMessage, lead, previousMessages) {
  logger.info('Analyzing reply', { leadId: lead._id });

  try {
    const prompt = prompts.buildReplyAnalysisPrompt(replyMessage, lead, previousMessages);
    const result = await callOpenRouter(prompt, { operation: 'analyzeReply', leadId: lead._id });

    const { classification, sentiment, extractedQuestions, keySignals, suggestedAction, reasoning } = result.data;

    if (!classification) {
      throw new Error('Incomplete reply analysis from AI');
    }

    return {
      replyAnalysis: {
        classification,
        sentiment: sentiment || 'neutral',
        extractedQuestions: Array.isArray(extractedQuestions) ? extractedQuestions : [],
        keySignals: Array.isArray(keySignals) ? keySignals : [],
        suggestedAction: suggestedAction || 'send_info',
        reasoning: reasoning || '',
      },
      meta: result.meta,
    };
  } catch (error) {
    logger.error('analyzeReply failed — using fallback', { leadId: lead._id, error: error.message });
    return {
      replyAnalysis: getFallbackReplyAnalysis(),
      meta: { fallback: true },
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. generateReply — Generate response to an inbound reply
// ─────────────────────────────────────────────────────────────────────────────
async function generateReply(lead, replyMessage, replyAnalysis, analysis) {
  logger.info('Generating reply', { leadId: lead._id, classification: replyAnalysis.classification });

  try {
    const prompt = prompts.buildReplyGenerationPrompt(lead, replyMessage, replyAnalysis, analysis);
    const result = await callOpenRouter(prompt, { operation: 'generateReply', leadId: lead._id });

    const { subject, body, previewText } = result.data;

    if (!subject || !body) {
      throw new Error('Incomplete reply from AI');
    }

    return {
      email: { subject, body, previewText: previewText || '' },
      meta: { ...result.meta, generationType: 'reply' },
    };
  } catch (error) {
    logger.error('generateReply failed — using fallback', { leadId: lead._id, error: error.message });
    return {
      email: getFallbackReply(lead, replyAnalysis),
      meta: { fallback: true, generationType: 'reply' },
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// FALLBACK LOGIC — When AI fails, use deterministic defaults
// ─────────────────────────────────────────────────────────────────────────────

function getFallbackAnalysis(lead) {
  const domain = lead.email.split('@')[1];
  const isFreeEmail = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com'].includes(domain);
  const hasCompany = !!lead.company;
  const hasMessage = !!lead.initialMessage;

  let score = 20;
  if (hasCompany) score += 15;
  if (!isFreeEmail) score += 10;
  if (hasMessage) score += 20;
  if (lead.name) score += 5;

  const classification = score >= 60 ? 'hot' : score >= 35 ? 'warm' : 'cold';

  return {
    intent: hasMessage ? 'explore' : 'unknown',
    score,
    classification,
    tags: hasCompany ? ['has_company'] : ['individual'],
    tone: hasCompany ? 'formal' : 'casual',
    approach: classification === 'hot' ? 'direct_pitch' : 'soft_intro',
    reasoning: 'Fallback analysis due to AI service unavailability.',
  };
}

function getFallbackStrategy(analysis) {
  const { classification, intent } = analysis;
  if (intent === 'buy' || classification === 'hot') {
    return { action: 'send_immediately', delayDays: 0, maxFollowUps: 3, skipReason: null };
  }
  if (classification === 'warm') {
    return { action: 'delay', delayDays: 1, maxFollowUps: 2, skipReason: null };
  }
  if (classification === 'cold') {
    return { action: 'delay', delayDays: 3, maxFollowUps: 1, skipReason: null };
  }
  return { action: 'delay', delayDays: 2, maxFollowUps: 2, skipReason: null };
}

function getFallbackInitialEmail(lead) {
  const firstName = lead.name ? lead.name.split(' ')[0] : 'there';
  return {
    subject: `Quick question about ${lead.company || 'your work'}`,
    body: `Hi ${firstName},\n\nI came across your details and wanted to reach out about how Imaginario could help with your marketing.\n\nWe help teams create personalized, AI-powered campaigns that actually convert — without the manual grind.\n\nWould it make sense to connect briefly this week?\n\nAlex\nImaginario`,
    previewText: 'A quick question about your marketing approach',
  };
}

function getFallbackFollowUp(lead, stepNumber) {
  const firstName = lead.name ? lead.name.split(' ')[0] : 'there';
  const messages = [
    {
      subject: `Following up — Imaginario`,
      body: `Hi ${firstName},\n\nWanted to share one thing that might be relevant for you: Imaginario's clients typically see a 40% improvement in reply rates within the first month.\n\nHappy to show you how, if it's relevant.\n\nAlex\nImaginario`,
      previewText: 'One result that might interest you',
    },
    {
      subject: `Last note from me`,
      body: `Hi ${firstName},\n\nI'll keep this short — if there's ever a moment when improving your outreach is a priority, I'd love to help.\n\nNo pressure at all. Feel free to reach out when the time is right.\n\nAlex\nImaginario`,
      previewText: 'The door is always open',
    },
  ];
  return messages[Math.min(stepNumber - 1, messages.length - 1)];
}

function getFallbackReplyAnalysis() {
  return {
    classification: 'asking_question',
    sentiment: 'neutral',
    extractedQuestions: [],
    keySignals: [],
    suggestedAction: 'send_info',
    reasoning: 'Fallback: unable to classify reply via AI.',
  };
}

function getFallbackReply(lead, replyAnalysis) {
  const firstName = lead.name ? lead.name.split(' ')[0] : 'there';
  if (replyAnalysis.classification === 'not_interested') {
    return {
      subject: `Re: Understood`,
      body: `Hi ${firstName},\n\nAbsolutely — no worries at all. I'll make sure you're not contacted again.\n\nFeel free to reach out if things ever change.\n\nAlex\nImaginario`,
      previewText: 'No worries — understood',
    };
  }
  return {
    subject: `Re: Great to hear from you`,
    body: `Hi ${firstName},\n\nThanks for getting back to me. Happy to share more details or set up a quick call — whichever works best for you.\n\nJust let me know!\n\nAlex\nImaginario`,
    previewText: 'Happy to share more',
  };
}

module.exports = {
  analyzeLead,
  decideStrategy,
  generateInitialEmail,
  generateFollowUp,
  analyzeReply,
  generateReply,
};
