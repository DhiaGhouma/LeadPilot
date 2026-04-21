# Imaginario × n8n Integration
## Complete Setup Guide + Manual Configuration Checklist

---

## ⚠️ THINGS YOU MUST CONFIGURE MANUALLY

### 1. GMAIL OAUTH2 CREDENTIALS (n8n)
**Where:** n8n → Settings → Credentials → New → Gmail OAuth2

**Steps:**
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project (or use existing)
3. Enable **Gmail API** under APIs & Services
4. Go to **OAuth 2.0 Client IDs** → Create new
5. Application type: **Web application**
6. Authorized redirect URI: `https://YOUR-N8N-HOST/rest/oauth2-credential/callback`
7. Copy Client ID and Client Secret into n8n credential
8. Click Connect → Authenticate with your Gmail account

**n8n nodes affected:**
- `Gmail — Read Emails`
- `Gmail — Send Email`

**Replace in JSON:**
```
"id": "REPLACE_WITH_GMAIL_CREDENTIAL_ID"
```

---

### 2. OPENAI API KEY (n8n)
**Where:** n8n → Settings → Credentials → New → OpenAI

**Steps:**
1. Go to [platform.openai.com](https://platform.openai.com)
2. API Keys → Create new secret key
3. Paste into n8n OpenAI credential
4. Ensure you have GPT-4o access (requires paid tier)

**n8n nodes affected:**
- `OpenAI — Generate Personalized Email`

**Replace in JSON:**
```
"id": "REPLACE_WITH_OPENAI_CREDENTIAL_ID"
```

---

### 3. REPLY-TO EMAIL ADDRESS
**Where:** `workflow-contact-leads.json` → `Gmail — Send Email` node

**Replace:**
```json
"replyTo": "REPLACE_WITH_YOUR_REPLY_TO_EMAIL"
```
**With:** `outreach@yourcompany.com` or your preferred reply address

---

### 4. BACKEND URL (n8n Environment Variable)
**Where:** n8n → Settings → Environment Variables

| Variable | Value | Description |
|---|---|---|
| `BACKEND_URL` | `https://api.yourapp.com` | Your Node.js backend (no trailing slash) |
| `N8N_BACKEND_SECRET` | `[32-char hex string]` | Shared secret for webhook auth |

**Generate the secret:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

### 5. BACKEND .env ADDITIONS
Add these to your **Node.js backend** `.env`:

```env
# n8n Integration
N8N_BACKEND_SECRET=same_secret_as_above
N8N_FETCH_LEADS_URL=https://your-n8n.com/webhook/fetch-leads
N8N_CONTACT_LEADS_URL=https://your-n8n.com/webhook/contact-leads
```

---

### 6. ADD n8n ROUTE TO BACKEND
Copy `backend-n8n-routes.js` to `src/routes/n8n.js`, then in `src/app.js`:

```js
const n8nRoutes = require('./routes/n8n');
app.use('/api/n8n', n8nRoutes);
```

This exposes:
- `POST /api/n8n/leads/update-status` — called BY n8n
- `POST /api/n8n/trigger/fetch-leads` — called by your CRM frontend
- `POST /api/n8n/trigger/contact-leads` — called by your CRM frontend

---

### 7. INTERNAL EMAIL DOMAIN FILTER
**Where:** `workflow-fetch-leads.json` → `Normalize Lead Data` Code node

**Line to update:**
```js
if (email.endsWith('@imaginario.ai')) continue;
```
**Change to your actual domain(s):**
```js
if (email.endsWith('@yourdomain.com') || email.endsWith('@yourotherdomain.com')) continue;
```

---

### 8. GMAIL LABEL / QUERY FILTER
**Where:** `workflow-fetch-leads.json` → `Gmail — Read Emails` node

**Current config:**
```json
"q": "is:unread in:inbox newer_than:1d"
```

**Adjust to your needs:**
- `newer_than:7d` — last 7 days
- `label:leads` — specific Gmail label
- `from:@yourtargetdomain.com` — only from certain domains
- `has:attachment` — emails with attachments

---

### 9. BATCH SIZE (for large lead volumes)
**Where:** `workflow-contact-leads.json` → `SplitInBatches — One Lead At a Time`

Current: `batchSize: 1` (safest for OpenAI rate limits)

For higher throughput, increase to 3–5, but ensure your OpenAI tier supports it.

---

### 10. N8N WORKFLOW IMPORT
**Steps:**
1. Open your n8n instance
2. Go to **Workflows** → Import from file
3. Import `workflow-fetch-leads.json`
4. Import `workflow-contact-leads.json`
5. Set credentials on each node (Gmail, OpenAI)
6. Set environment variables (BACKEND_URL, N8N_BACKEND_SECRET)
7. Toggle each workflow to **Active**

---

## 🔁 DATA FLOW SUMMARY

```
CRM Frontend
    │
    ├── Click "Refresh" ──▶ POST /api/n8n/trigger/fetch-leads (backend)
    │                              │
    │                              └──▶ n8n /webhook/fetch-leads
    │                                         │
    │                                         ├── Gmail Read Emails
    │                                         ├── Normalize Leads
    │                                         └── POST /api/leads/bulk (backend)
    │
    └── Click "Contact" ──▶ POST /api/n8n/trigger/contact-leads (backend)
                                   │
                                   └──▶ n8n /webhook/contact-leads
                                              │
                                              ├── SplitInBatches (1 at a time)
                                              ├── OpenAI → Generate email
                                              ├── Gmail → Send email
                                              └── POST /api/n8n/leads/update-status (backend)
```

---

## 🚀 SCALABILITY IMPROVEMENTS

### Immediate (do before launch)
1. **Add retry logic** — wrap HTTP Request nodes with n8n's built-in retry settings (3 retries, exponential backoff)
2. **Add rate limiting header** — track OpenAI tokens in metadata to stay under TPM limits
3. **Validate webhook secret** in backend middleware (already in `backend-n8n-routes.js`)

### Short-term (post-launch)
4. **Separate Gmail accounts** — use a dedicated `outreach@` account for sending (keeps inbox clean)
5. **Add n8n execution logging** — pipe n8n webhook to a logging service (Datadog, Logtail)
6. **Email provider swap** — replace Gmail SMTP with Resend or SendGrid for better deliverability + analytics

### Long-term (scale)
7. **Replace n8n with BullMQ** for the contact pipeline if volume exceeds 500 leads/day
8. **Add domain warmup** — send max 50 emails/day per domain for first 30 days
9. **Split workflows** — separate "generate" and "send" steps so failures don't waste OpenAI tokens

---

## 📁 FILES IN THIS PACKAGE

| File | Purpose |
|---|---|
| `workflow-fetch-leads.json` | Import into n8n — Gmail → Backend pipeline |
| `workflow-contact-leads.json` | Import into n8n — AI Email → Send → Log pipeline |
| `backend-n8n-routes.js` | Add to your Node.js backend (`src/routes/n8n.js`) |
| `.env.n8n.example` | Environment variables reference |
| `README.md` | This file |
