# 🤖 Imaginario — AI Lead Engagement Engine

> A production-ready AI-powered sales agent that analyzes leads, decides engagement strategy, generates personalized messages, and automates follow-up sequences.

---

## 📐 Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    IMAGINARIO AI AGENT                          │
│                                                                 │
│  ┌──────────────┐    ┌──────────────────┐    ┌──────────────┐ │
│  │  REST API    │───▶│  Strategy Engine  │───▶│  AI Service  │ │
│  │  (Express)   │    │  (Orchestrator)   │    │ (OpenRouter) │ │
│  └──────────────┘    └──────────────────┘    └──────────────┘ │
│         │                     │                      │         │
│         ▼                     ▼                      ▼         │
│  ┌──────────────┐    ┌──────────────────┐    ┌──────────────┐ │
│  │  Validation  │    │  Automation      │    │   Prompt     │ │
│  │  Middleware  │    │  Engine (Queue)  │    │   Library    │ │
│  └──────────────┘    └──────────────────┘    └──────────────┘ │
│         │                     │                                 │
│         ▼                     ▼                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                    MongoDB                                │  │
│  │           Lead Model  │  Interaction Model               │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

## 🔄 Full Pipeline Flow

```
Lead Input (API/Bulk)
        │
        ▼
   Lead Created (status: new)
        │
        ▼
   AI Analysis ──── analyzeLead()
   ├── intent: buy / explore / unknown
   ├── score: 0–100
   ├── classification: hot / warm / cold
   ├── tone: formal / casual / persuasive
   └── approach: direct_pitch / soft_intro / value_first
        │
        ▼
   Strategy Decision ──── decideStrategy()
   ├── send_immediately ──▶ generateInitialEmail() ──▶ sent
   ├── delay            ──▶ scheduleFollowUp(day N)
   └── skip             ──▶ status: closed
        │
        ▼ (after delay or immediately)
   Initial Email Sent (status: contacted)
        │
        ├── [No reply after X days] ──▶ Follow-up #1
        │                               Follow-up #2 (if no reply)
        │                               Follow-up #3 / Breakup email
        │                               [Max reached] ──▶ status: closed
        │
        └── [Reply received] ──▶ analyzeReply()
              ├── interested      ──▶ generateReply() + book demo
              ├── not_interested  ──▶ graceful close
              └── asking_question ──▶ answer + next step
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js >= 18
- MongoDB (local or Atlas)
- OpenRouter API key

### Installation

```bash
# Clone and install
git clone <your-repo>
cd imaginario-agent
npm install

# Configure environment
cp .env.example .env
# Edit .env with your MongoDB URI and OpenRouter API key

# Start development server
npm run dev

# Start production server
npm start
```

---

## 📡 API Reference

### `POST /api/leads` — Ingest a single lead
```json
{
  "email": "sarah@acme.com",
  "name": "Sarah Chen",
  "company": "Acme Corp",
  "message": "Saw your product at the summit, want to learn more",
  "tags": ["startup", "inbound"],
  "source": "api"
}
```
**Response `201`:**
```json
{
  "success": true,
  "message": "Lead ingested and processing started",
  "lead": {
    "id": "665f...",
    "email": "sarah@acme.com",
    "status": "new",
    "createdAt": "2024-01-15T10:00:00Z"
  }
}
```

---

### `POST /api/leads/bulk` — Bulk import (max 100)
```json
{
  "leads": [
    { "email": "a@company.com", "name": "Alice", "company": "Company A" },
    { "email": "b@startup.io", "name": "Bob", "tags": ["startup"] }
  ]
}
```

---

### `GET /api/leads` — List leads
```
GET /api/leads?status=contacted&classification=hot&page=1&limit=20&sortBy=analysis.score&sortOrder=desc
```

---

### `GET /api/leads/stats` — Dashboard statistics
**Response:**
```json
{
  "success": true,
  "stats": {
    "totalLeads": 142,
    "replyRate": "23.2%",
    "conversionRate": "8.5%",
    "byStatus": { "new": 12, "contacted": 67, "replied": 33, "converted": 12, "closed": 18 },
    "byClassification": { "hot": 28, "warm": 61, "cold": 53 },
    "queue": { "pendingJobs": 14, "processedCount": 89, "failedCount": 2 }
  }
}
```

---

### `GET /api/leads/:id` — Get lead with full interaction history

---

### `DELETE /api/leads/:id` — Close/unsubscribe a lead

---

### `POST /api/reply` — Process an inbound reply
```json
{
  "email": "sarah@acme.com",
  "message": "Thanks for reaching out! What does pricing look like for a team of 10?"
}
```
**Response:**
```json
{
  "success": true,
  "result": {
    "leadId": "665f...",
    "leadStatus": "replied",
    "replyClassification": "asking_question",
    "sentiment": "positive",
    "suggestedAction": "send_info",
    "keySignals": ["pricing inquiry", "team size mentioned"],
    "generatedReply": {
      "subject": "Re: Pricing for your team",
      "body": "Hi Sarah,\n\nGreat question — for a team of 10, you'd be looking at our Growth plan..."
    }
  }
}
```

---

## 🧠 AI Service Layer

All AI functions use OpenRouter (default: `anthropic/claude-3.5-sonnet:beta`) with structured JSON outputs:

| Function | Purpose | Fallback |
|---|---|---|
| `analyzeLead()` | Score, classify, detect intent | Deterministic scoring |
| `decideStrategy()` | Choose action & timing | Classification-based rules |
| `generateInitialEmail()` | First personalized outreach | Template fallback |
| `generateFollowUp()` | Follow-up #1, #2, #3 | Static templates |
| `analyzeReply()` | Classify inbound reply | Default "asking_question" |
| `generateReply()` | Respond to inbound reply | Context-based template |

---

## ⚙️ Environment Variables

| Variable | Description | Default |
|---|---|---|
| `PORT` | Server port | `3000` |
| `MONGODB_URI` | MongoDB connection string | — |
| `OPENROUTER_API_key` | OpenRouter API key | — |
| `NODE_ENV` | Environment | `development` |
| `FOLLOWUP_DELAY_DAYS` | Days between follow-ups | `3` |
| `MAX_FOLLOWUPS` | Max follow-up emails | `3` |
| `LOG_LEVEL` | Winston log level | `info` |
| `LOG_DIR` | Log files directory | `./logs` |
| `RATE_LIMIT_MAX` | Requests per window | `100` |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window (ms) | `900000` |

---

## 📦 Project Structure

```
imaginario-agent/
├── src/
│   ├── app.js                   # Express app + startup
│   ├── config/
│   │   ├── database.js          # MongoDB connection w/ retry
│   │   └── logger.js            # Winston structured logging
│   ├── models/
│   │   ├── Lead.js              # Lead schema + virtuals
│   │   └── Interaction.js       # All communications schema
│   ├── prompts/
│   │   └── index.js             # All prompt engineering (versioned)
│   ├── services/
│   │   ├── aiService.js         # OpenRouter API calls + fallbacks
│   │   ├── strategyEngine.js    # Orchestration pipeline
│   │   ├── automationEngine.js  # Queue bridge
│   │   └── replyHandler.js      # Inbound reply processing
│   ├── queues/
│   │   └── followUpQueue.js     # In-memory job queue
│   ├── controllers/
│   │   ├── leadController.js    # Lead CRUD + bulk
│   │   └── replyController.js   # Reply handling
│   ├── routes/
│   │   ├── leads.js             # Lead routes
│   │   └── replies.js           # Reply routes
│   └── middleware/
│       ├── validator.js         # express-validator rules
│       └── errorHandler.js      # Global error + 404
├── logs/                        # Auto-created log files
├── .env.example
├── package.json
└── README.md
```

---

## 🔧 Lead Status Lifecycle

```
new → analyzed → contacted → replied → converted
                                     └──▶ closed
              └──▶ closed (skipped)
```

---

## 🏗️ Production Scaling Recommendations

### 1. Replace In-Memory Queue → BullMQ + Redis
```bash
npm install bullmq ioredis
```
The `followUpQueue.js` abstraction is already designed for this swap.

### 2. Add Email Provider Integration
Replace the `status: 'sent'` mock in `strategyEngine.js` with:
- **SendGrid**: `@sendgrid/mail`
- **Resend**: `resend`
- **Postmark**: `postmark`

### 3. Add Webhook Receiver
For real email replies, integrate with:
- SendGrid Inbound Parse
- Postmark Inbound
- Mailgun Routes

Point them to `POST /api/reply`.

### 4. Scale AI Calls
- Add request batching for bulk imports
- Use `claude-haiku` for classification (faster/cheaper)
- Use `claude-sonnet` for message generation (higher quality)
- Cache analysis results for duplicate leads

### 5. Add Observability
- **Metrics**: Prometheus + Grafana
- **Tracing**: OpenTelemetry
- **Alerts**: PagerDuty on queue failures

### 6. Database
- Add MongoDB indexes (already defined in models)
- Consider read replicas for analytics queries
- Archive closed leads after 90 days

---

## 🛡️ Security Features

- **Helmet.js** — HTTP security headers
- **CORS** — Configurable origin allowlist
- **Rate limiting** — Global + endpoint-specific
- **Input validation** — express-validator on all endpoints
- **No API key in responses** — AI metadata stripped from public responses
- **Graceful shutdown** — Clean connection close on SIGTERM

---

## 📊 Prompt Engineering Notes

All prompts in `src/prompts/index.js` are:
- **Versioned** (`PROMPT_VERSION`) for A/B testing and rollback
- **Strict JSON output** — the model is instructed to return only JSON, no markdown
- **Brand-contextualized** — every prompt includes Imaginario's brand voice
- **Fallback-safe** — JSON parsing errors trigger deterministic fallbacks

To update a prompt without breaking production:
1. Increment `PROMPT_VERSION`
2. Update the prompt function
3. Monitor the `promptVersion` field in `Interaction.aiMetadata`

---

*Built for Imaginario © 2024 — AI Marketing, Engineered.*
