<div align="center">

<br />

# LeadPilot · AI Lead Engagement Engine

**An autonomous AI sales agent that ingests leads, scores intent, generates personalized outreach, automates follow-ups, and handles replies — end to end.**

<br />

[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-4.x-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com)
[![MongoDB](https://img.shields.io/badge/MongoDB-8.x-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://mongodb.com)
[![n8n](https://img.shields.io/badge/n8n-Workflows-EA4B71?style=flat-square&logo=n8n&logoColor=white)](https://n8n.io)
[![Claude](https://img.shields.io/badge/Claude-Sonnet_4-8B5CF6?style=flat-square)](https://anthropic.com)
[![License](https://img.shields.io/badge/License-MIT-22D3EE?style=flat-square)](LICENSE)

<br />

[Overview](#overview) · [Architecture](#architecture) · [Features](#features) · [Quick Start](#quick-start) · [API Reference](#api-reference) · [n8n Workflows](#n8n-workflows) · [Configuration](#configuration) · [Roadmap](#roadmap)

<br />

</div>

---

## Overview

LeadPilot is a production-ready AI sales agent built for teams that want to turn a list of email addresses into a fully automated outreach machine — without writing a single email manually.

It does what a great SDR does: reads context, decides the best approach, writes something worth opening, follows up intelligently, and handles replies with the right tone. The difference is it runs at scale, 24/7, with full auditability.

**Three components work together:**

| Layer | Tech | Responsibility |
|---|---|---|
| **Backend** | Node.js · Express · MongoDB | Business logic, AI analysis, data storage, API |
| **Automation** | n8n (5 workflows) | Gmail ingestion, email sending, scheduling, GDPR |
| **Frontend** | React / HTML · Dark-mode CRM | Lead management, pipeline visibility, controls |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         LeadPilot SYSTEM                           │
│                                                                     │
│   ┌──────────────┐       ┌──────────────────┐      ┌────────────┐  │
│   │  CRM Frontend│──────▶│  Express Backend  │─────▶│  MongoDB   │  │
│   │  (React/HTML)│◀──────│  + Claude API     │◀─────│  Database  │  │
│   └──────────────┘       └────────┬─────────┘      └────────────┘  │
│                                   │  Webhooks (HMAC signed)         │
│                          ┌────────▼─────────┐                      │
│                          │   n8n Workflows   │                      │
│                          │                  │                      │
│                          │  WF01 · Contact  │                      │
│                          │  WF02 · Reply    │                      │
│                          │  WF03 · Follow-up│                      │
│                          │  WF04 · GDPR     │                      │
│                          │  WF05 · Errors   │                      │
│                          └────────┬─────────┘                      │
│                                   │                                 │
│                          ┌────────▼─────────┐                      │
│                          │  Gmail · OpenAI  │                      │
│                          │  Slack · PagerDuty│                     │
│                          └──────────────────┘                      │
└─────────────────────────────────────────────────────────────────────┘
```

### Lead Data Flow

```
Lead Input (API / Gmail / Bulk)
        │
        ▼
  Lead Created ──▶ Claude analyzes (score 0–100, intent, tone, approach)
        │
        ▼
  Strategy Engine
  ├── Hot (70–100)  ──▶  Send immediately
  ├── Warm (40–69)  ──▶  Delay N days
  └── Cold (0–39)   ──▶  Delay or skip
        │
        ▼
  Initial Email Generated (A/B variant) ──▶ Sent via Gmail
        │
        ├── No reply after X days ──▶ Follow-up #1 (new angle)
        │                         ──▶ Follow-up #2 (case study)
        │                         ──▶ Follow-up #3 (breakup email)
        │
        └── Reply received ──▶ Classify (7 types) ──▶ Route + Auto-respond
              ├── interested        → AI reply + book demo
              ├── meeting_request   → Calendar link + Slack alert
              ├── converted         → Mark converted + Slack 🎉
              ├── asking_question   → Answer + next step
              ├── not_interested    → Graceful close
              ├── out_of_office     → Parse return date + reschedule
              └── unsubscribe       → GDPR-compliant removal + confirm
```

---

## Features

### AI Analysis Engine

- **Lead scoring** — 0 to 100 based on domain quality, company presence, message signals, buying intent
- **Intent classification** — `buy` / `explore` / `unknown`
- **Smart classification** — `hot` / `warm` / `cold`
- **Tone detection** — `formal` / `casual` / `persuasive`
- **Approach selection** — `direct_pitch` / `soft_intro` / `value_first`
- **Score decay** — Score drops 2 pts/day without interaction, softening follow-up tone automatically
- **Fallback scoring** — Deterministic rules kick in if Claude API is unavailable

### Email Generation

- **A/B variant testing** — Variant A (value-first) vs Variant B (question-first), alternated per lead
- **Personalized by context** — References company name, initial message, lead classification
- **Step-aware follow-ups** — Step 1 = new angle, Step 2 = case study, Step 3 = breakup email
- **Re-engagement emails** — Fresh angle for leads silent 21+ days
- **AI fallback templates** — Branded fallback email if OpenAI fails. Lead always gets contacted.

### Reply Intelligence

- **7-way classification** — interested, not_interested, asking_question, meeting_request, converted, out_of_office, unsubscribe_request, complaint
- **Meeting detection** — Extracts proposed times, sends calendar link, fires Slack alert
- **OOO handling** — Parses return date, pauses follow-up sequence until then
- **Conversion tracking** — Marks lead converted, instant Slack notification
- **Complaint routing** — Slack alert only. No auto-reply. Human handles it.
- **Keyword fallback** — If AI classification fails, regex-based classifier takes over

### Automation Engine

- **Scheduled follow-ups** — Cron every 6 hours, checks due leads, sends with 5-second stagger
- **OOO guard** — Skips leads with a future `resumeFollowUpsAt` date
- **Unsubscribe guard** — Double-checks suppression status before every send
- **Rate limiting** — 4-second delay between sends prevents Gmail suspension
- **Job queue** — In-memory queue (swap to BullMQ + Redis for production scale)

### Error Handling & Resilience

- **HMAC signature verification** — Every n8n webhook call signed by backend, verified before processing
- **Gmail auto-retry** — Waits 30 seconds, retries once on send failure
- **HTTP 3-retry** — All backend update calls retry 3× with 2-second backoff
- **GDPR delete 5-retry** — Unsubscribe mutations never lost
- **Error categorization** — 8 categories: AUTH, NETWORK, RATE_LIMIT, AI_SERVICE, EMAIL_DELIVERY, VALIDATION, DATABASE, GENERAL
- **PagerDuty escalation** — Critical errors only (auth failures, database crashes)
- **Slack alerts** — Color-coded by severity level

### Compliance

- **GDPR Article 17** — Right to erasure endpoint with full audit trail
- **Suppression list** — Add / remove / check / delete via dedicated workflow
- **Unsubscribe confirmation** — Confirmation email sent on every unsubscribe request
- **No data stored in n8n** — All persistence lives in MongoDB. n8n is stateless.

---

## Quick Start

### Prerequisites

- Node.js >= 18
- MongoDB (local or Atlas)
- Anthropic API key (Claude Sonnet)
- n8n instance (self-hosted or cloud)
- Gmail account with OAuth2 configured
- OpenAI API key (for n8n workflows)

### 1. Clone and Install

```bash
git clone https://github.com/your-org/imaginario-agent
cd LeadPilot-agent
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env — see Configuration section for all variables
```

### 3. Start the Backend

```bash
npm run dev     # Development (nodemon + debug logging)
npm start       # Production
```

Confirm it's running:

```bash
curl http://localhost:3000/health
```

```json
{
  "status": "ok",
  "service": "imaginario-ai-agent",
  "database": "connected",
  "environment": "development"
}
```

### 4. Import n8n Workflows

1. Open your n8n instance → **Workflows → Import from file**
2. Import each file from `imaginario-n8n-v3/workflows/`
3. On each workflow, assign your **Gmail OAuth2** and **OpenAI** credentials
4. Add environment variables in **n8n Settings → Environment Variables**
5. Toggle all workflows to **Active**

### 5. Ingest Your First Lead

```bash
curl -X POST http://localhost:3000/api/leads \
  -H "Content-Type: application/json" \
  -d '{
    "email": "sarah@acme.com",
    "name": "Sarah Chen",
    "company": "Acme Corp",
    "message": "Saw your product at the summit, very interested"
  }'
```

The lead is created, Claude analyzes it in the background, and the outreach pipeline starts automatically.

---

## API Reference

All endpoints return `{ success: boolean, ...data }`. Errors include `{ success: false, error: string, details?: array }`.

### Leads

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/leads` | Ingest a single lead → triggers AI pipeline async |
| `POST` | `/api/leads/bulk` | Import up to 100 leads (500ms stagger per lead) |
| `GET` | `/api/leads` | Paginated list — filter by status, classification, tag |
| `GET` | `/api/leads/stats` | Dashboard stats: reply rate, conversion, queue |
| `GET` | `/api/leads/:id` | Lead detail with full interaction history |
| `DELETE` | `/api/leads/:id` | Close and unsubscribe a lead |

### Reply Handling

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/reply` | Process an inbound reply: classify → cancel FUs → auto-respond |

### n8n Integration (internal)

These endpoints require the `X-N8N-Secret` header and are called only by n8n workflows.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/n8n/leads/update-status` | Update lead status after a send |
| `POST` | `/api/n8n/leads/update-followup` | Advance follow-up step counter |
| `POST` | `/api/n8n/leads/pre-flight` | Pre-send suppression + daily quota check |
| `POST` | `/api/n8n/leads/mark-converted` | Mark lead as converted |
| `POST` | `/api/n8n/reply/process` | Log inbound reply + classification result |
| `POST` | `/api/n8n/suppression/add` | Add email to suppression list |
| `POST` | `/api/n8n/suppression/remove` | Remove email from suppression list |
| `GET` | `/api/n8n/suppression/check` | Check suppression status |
| `POST` | `/api/n8n/gdpr/delete-lead` | GDPR Article 17 erasure with audit trail |
| `GET` | `/api/n8n/leads/due-followups` | Fetch leads due for follow-up (called by cron) |
| `POST` | `/api/n8n/errors/log` | Log workflow error from n8n |

### Example: Bulk Import

```bash
curl -X POST http://localhost:3000/api/leads/bulk \
  -H "Content-Type: application/json" \
  -d '{
    "leads": [
      { "email": "a@company.com", "name": "Alice", "company": "Company A" },
      { "email": "b@startup.io",  "name": "Bob",   "tags": ["startup"] }
    ]
  }'
```

### Example: Process a Reply

```bash
curl -X POST http://localhost:3000/api/reply \
  -H "Content-Type: application/json" \
  -d '{
    "email": "sarah@acme.com",
    "message": "Thanks for reaching out! What does pricing look like for 30 seats?"
  }'
```

### Example: Get Stats

```bash
curl http://localhost:3000/api/leads/stats
```

```json
{
  "success": true,
  "stats": {
    "totalLeads": 142,
    "replyRate": "23.9%",
    "conversionRate": "8.5%",
    "byStatus": { "new": 12, "contacted": 67, "replied": 33, "converted": 12 },
    "byClassification": { "hot": 28, "warm": 61, "cold": 53 },
    "queue": { "pendingJobs": 14, "processedCount": 89 }
  }
}
```

---

## n8n Workflows

Five stateless workflows — each with full error handling and no data stored inside n8n.

| # | Workflow | Trigger | Key Features |
|---|---|---|---|
| 01 | **Contact Pipeline** | `POST /webhook/contact-leads` | HMAC auth, pre-flight suppression check, A/B email variants, AI fallback template, Gmail auto-retry, 3× HTTP retry |
| 02 | **Reply Handler** | `POST /webhook/inbound-reply` | 7-way classifier, meeting detection, conversion tracking, OOO rescheduling, GDPR-compliant unsubscribe, complaint routing |
| 03 | **Follow-up Engine** | Cron every 6 hours | OOO-aware, score decay (2pts/day), step-aware AI prompts, prior email context, 5s stagger between sends |
| 04 | **Suppression / GDPR** | `POST /webhook/manage-suppression` | add / remove / check / gdpr_delete (5 retries, Article 17 compliance metadata) |
| 05 | **Global Error Handler** | n8n Error Trigger | 8-category classification, Slack alerts, PagerDuty for critical only, 3× backend log retry |

### n8n Environment Variables

Set in **n8n → Settings → Environment Variables**:

```
BACKEND_URL            https://api.yourapp.com
N8N_BACKEND_SECRET     <32-char hex>
N8N_HMAC_SECRET        <32-char hex — different value from above>
SLACK_WEBHOOK_URL      https://hooks.slack.com/services/...
PAGERDUTY_WEBHOOK_URL  https://events.pagerduty.com/v2/enqueue  # optional
PAGERDUTY_KEY          your_routing_key                         # optional
```

Generate secrets:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Error Handling Policy

Every failure point has a predetermined outcome — nothing silently drops.

| Failure | Strategy | Retry | Fallback |
|---|---|---|---|
| HMAC auth fail | Stop pipeline immediately | None | None — bad request rejected |
| OpenAI API failure | Continue with fallback | None | ✅ Branded fallback email sent |
| Gmail send fail (1st) | Wait 30s, retry once | 1× after 30s | — |
| Gmail send fail (2nd) | Mark failed, continue batch | None | ✅ `send_failed` reported to backend |
| Backend HTTP update | Retry with backoff | 3× at 2s | — |
| GDPR delete | Retry until durable | 5× at 3s | — |
| Reply classification AI fail | Keyword-based fallback | None | ✅ Regex classifier |
| Reply generation AI fail | Context-based template | None | ✅ Safe branded reply |

---

## Configuration

Full `.env` reference:

```bash
# ── Server ──────────────────────────────────────────────────────────
PORT=3000
NODE_ENV=development

# ── Database ─────────────────────────────────────────────────────────
MONGODB_URI=mongodb://localhost:27017/imaginario_agent

# ── AI — Claude (backend analysis + generation) ───────────────────────
ANTHROPIC_API_KEY=sk-ant-...

# ── n8n Shared Secrets ────────────────────────────────────────────────
# Generate each with: node -e "require('crypto').randomBytes(32).toString('hex')"
N8N_BACKEND_SECRET=<32-char hex>   # n8n → backend auth header
N8N_HMAC_SECRET=<32-char hex>      # backend → n8n payload signing (different value)

# ── n8n Webhook URLs (fill after importing workflows) ─────────────────
N8N_CONTACT_LEADS_URL=https://your-n8n.com/webhook/contact-leads
N8N_INBOUND_REPLY_URL=https://your-n8n.com/webhook/inbound-reply
N8N_SUPPRESSION_URL=https://your-n8n.com/webhook/manage-suppression

# ── Follow-up Scheduling ─────────────────────────────────────────────
FOLLOWUP_DELAY_DAYS=3              # Days between follow-ups
MAX_FOLLOWUPS=3                    # Max emails per lead before closing

# ── Rate Limiting ─────────────────────────────────────────────────────
RATE_LIMIT_WINDOW_MS=900000        # 15 minutes
RATE_LIMIT_MAX=100                 # Requests per window

# ── Logging ───────────────────────────────────────────────────────────
LOG_LEVEL=info                     # error | warn | info | debug
LOG_DIR=./logs
```

---

## Project Structure

```
imaginario-agent/
├── src/
│   ├── app.js                        Express server, middleware, graceful shutdown
│   ├── config/
│   │   ├── database.js               MongoDB with exponential backoff retry
│   │   └── logger.js                 Winston + daily log rotation
│   ├── models/
│   │   ├── Lead.js                   Lead schema: analysis + strategy embedded
│   │   └── Interaction.js            All messages with full AI metadata
│   ├── prompts/
│   │   └── index.js                  6 versioned prompt builders, strict JSON output
│   ├── services/
│   │   ├── aiService.js              Claude API: 6 functions, retry, deterministic fallbacks
│   │   ├── strategyEngine.js         Orchestrator: analyze → decide → act
│   │   ├── automationEngine.js       Queue bridge — swappable to BullMQ
│   │   └── replyHandler.js           Inbound reply: classify → cancel queue → auto-reply
│   ├── queues/
│   │   └── followUpQueue.js          In-memory scheduler (10s/day dev, real days prod)
│   ├── controllers/
│   │   ├── leadController.js         CRUD, bulk import, stats, pagination
│   │   └── replyController.js        Reply endpoint
│   ├── routes/
│   │   ├── leads.js
│   │   ├── replies.js
│   │   └── n8n.js                    Internal n8n integration endpoints
│   └── middleware/
│       ├── validator.js              express-validator for all endpoints
│       └── errorHandler.js           Global error + 404 handlers
│
├── imaginario-n8n-v3/
│   └── workflows/
│       ├── 01-contact-robust.json
│       ├── 02-reply-handler-smart.json
│       └── 03-04-05-followup-suppression-errors.json
│
├── imaginario-frontend/
│   └── index.html                    Dark-mode CRM dashboard (zero dependencies)
│
├── logs/
├── .env.example
└── package.json
```

---

## Lead Lifecycle

```
new → analyzed → contacted → replied → converted
                           └──────────────────── → closed
          └── closed  (skipped by strategy engine)
```

| Status | Meaning |
|---|---|
| `new` | Ingested, not yet analyzed |
| `analyzed` | Claude has scored and classified the lead |
| `contacted` | Initial email sent |
| `replied` | Inbound reply received |
| `converted` | Lead confirmed they want to proceed |
| `closed` | Max follow-ups reached, skipped, or manually closed |
| `unsubscribed` | GDPR removal — no further contact ever |

---

## Prompt Engineering

All 6 prompts live in `src/prompts/index.js`. Every prompt is:

- **Versioned** (`PROMPT_VERSION`) for rollback tracking and A/B comparison
- **Strict JSON output** — model returns only JSON, no markdown
- **Brand-contextualized** — Imaginario voice baked into every system message
- **Fallback-safe** — deterministic fallback in `aiService.js` if parsing fails

| Prompt | Output fields |
|---|---|
| `buildLeadAnalysisPrompt` | intent, score, classification, tags, tone, approach, reasoning |
| `buildStrategyPrompt` | action, delayDays, maxFollowUps, skipReason |
| `buildInitialEmailPrompt` | subject, body, previewText |
| `buildFollowUpPrompt` | subject, body, previewText |
| `buildReplyAnalysisPrompt` | classification, sentiment, questions, signals, action, reasoning |
| `buildReplyGenerationPrompt` | subject, body, previewText |

---

## Scaling to Production

The current architecture handles ~500 leads/day comfortably. For higher volume:

**Replace in-memory queue → BullMQ + Redis**

The `followUpQueue.js` abstraction is designed for this swap — no other files change.

```bash
npm install bullmq ioredis
```

**Replace Gmail → dedicated email API**

For deliverability, analytics, and volume beyond Gmail's daily limits:

```bash
npm install resend        # Recommended — clean API, great deliverability
npm install @sendgrid/mail # Alternative with more analytics
```

Update the Gmail Send nodes in n8n to HTTP Request nodes pointing at the provider API.

**Add model routing**

Use `claude-haiku` for classification (faster, cheaper) and `claude-sonnet` for generation (higher quality). The AI service layer already abstracts model selection per function.

**Domain warmup**

For new sending domains, cap at 50 emails/day for the first 30 days. Increase the 5-second stagger in WF03 during this period.

---

## Security

| Layer | Implementation |
|---|---|
| Webhook auth | HMAC-SHA256 signatures on all backend → n8n calls |
| n8n → backend | Shared secret in `X-N8N-Secret` header, verified by middleware |
| HTTP headers | Helmet.js on all Express routes |
| Rate limiting | Global (100 req/15min) + stricter limit on bulk import |
| Input validation | express-validator on every public endpoint |
| GDPR compliance | Article 17 deletion with audit trail, 5-retry durability |
| Unsubscribes | 5 retries — never silently dropped |
| Suppression list | Pre-checked before every outbound email |
| Credentials | All secrets via n8n Credential store — never hardcoded in workflows |

---

## Known Limitations

| Limitation | Impact | Mitigation |
|---|---|---|
| Gmail daily send limit | 500/day (free), 2000/day (Workspace) | Switch to Resend or SendGrid |
| In-memory job queue | Lost on server restart | Swap to BullMQ + Redis |
| n8n execution history | Fills disk over time | Set pruning in n8n settings |
| No email open/click tracking | Can't detect engagement | Integrate email provider tracking |
| Single Claude model | No cost/speed tradeoff per task | Add model routing per function |

---

## Roadmap

- [ ] BullMQ + Redis job queue
- [ ] Resend / SendGrid email provider
- [ ] Email open and click tracking
- [ ] Multi-model routing (Haiku for classify, Sonnet for generate)
- [ ] Inbound webhook from email provider (Resend, SendGrid Parse)
- [ ] Lead enrichment (Clearbit / Apollo)
- [ ] CRM export (HubSpot, Salesforce)
- [ ] A/B test result analytics dashboard
- [ ] Multi-tenant support with team workspaces

---

## Contributing

```bash
# Fork → clone → branch
git checkout -b feature/your-feature

# Make changes, then test
npm test

# Submit PR against main
```

Prompt changes must increment `PROMPT_VERSION` and include before/after output examples in the PR description.

---

## License

MIT — see [LICENSE](LICENSE) for details.

---

<div align="center">

Built for Imaginario · AI Marketing, Engineered.

</div>
