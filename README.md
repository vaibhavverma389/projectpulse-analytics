# ProjectPulse — Centralized Visitor Tracker

A lightweight, privacy-conscious MERN Stack visitor analytics platform built to monitor seven web applications from one unified dashboard:

- **Digital Mandi** (`mandi`) — `https://digital-mandi-vaibhav.vercel.app/`
- **Smart Bus Booking System** (`bus`) — `https://bus-bookings-project.vercel.app/`
- **Studifyo** (`studifyo`) — `https://studifyo.vercel.app/dashboard`
- **Link Shortener** (`linkshortner`) — `https://linkshortner-vaibhav.vercel.app/`
- **Student Management System** (`student`) — `https://student-management-system-vaibhav.vercel.app/students`
- **E-Commerce Sales Analytics** (`ecommerce`) — `https://ecommerce-sales-analytics-dashboard-ten.vercel.app/`
- **Developer Portfolio** (`portfolio`) — `https://vaibhav-verma-portfolio.netlify.app/`

---

## Architecture & Folder Structure

```text
projectpulse/
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.js                  # Express app, CORS allowlists, Helmet, routes
│       ├── server.js               # HTTP + authenticated Socket.IO server
│       ├── cli/
│       │   └── setupAdmin.js       # Private CLI for single-admin TOTP QR & recovery codes
│       ├── config/
│       │   ├── db.js               # MongoDB Atlas connection & project seeding
│       │   ├── env.js              # Environment configuration
│       │   └── projects.js         # Registered project metadata
│       ├── middleware/
│       │   ├── auth.js             # HTTP & Socket.IO JWT cookie verification
│       │   ├── rateLimit.js        # Login, tracking & API rate limiters
│       │   └── validate.js         # Zod input validation schemas
│       ├── models/
│       │   ├── Admin.js            # Single-admin TOTP & replay protection model
│       │   ├── Project.js          # Project counters
│       │   ├── VisitorSession.js   # Session telemetry + 30-day TTL index
│       │   └── VisitorEvent.js     # Click/demo/pageview/exit events + 30-day TTL index
│       ├── public/
│       │   └── tracker.js          # Common lightweight frontend tracking script
│       ├── routes/
│       │   ├── authRoutes.js       # POST /api/auth/login, logout, me
│       │   ├── trackRoutes.js      # POST /api/track/:project, heartbeat, events
│       │   └── analyticsRoutes.js  # GET /api/visitors/:project, stats, sessions/:id
│       ├── services/
│       │   ├── geoService.js       # GeoIP + IPinfo lookup with in-memory TTL cache
│       │   ├── ipService.js        # Trusted proxy IP extraction & IPv4/IPv6 masking
│       │   ├── sanitizeService.js  # Sensitive query param & PII stripping
│       │   ├── sessionService.js   # Atomic session upserts, heartbeats, 90s sweeper
│       │   ├── statsService.js     # Aggregations, IST date bucketing, filters
│       │   ├── totpService.js      # AES-256-GCM encryption, otplib verify, recovery codes
│       │   └── uaService.js        # UA Parser + bot/automation detection
│       └── socket/
│           └── socketHandler.js    # Real-time broadcasts & 15s inactivity sweeper
├── frontend/
│   ├── .env.example
│   ├── vercel.json                 # SPA rewrite rule for Vercel
│   ├── package.json
│   └── src/
│       ├── api/client.js           # Credentialed fetch & Socket.IO client
│       ├── components/             # Layout, KPIs, Charts, Filters, Table, Drawer
│       ├── context/AuthContext.jsx # Single-admin auth state
│       ├── pages/                  # Dashboard, Live Visitors, TOTP Login
│       └── utils/formatters.js     # UTC -> IST formatting & helpers
├── .env.example
└── README.md
```

---

## Features & Privacy Controls

- **Single-Admin Google Authenticator (TOTP) Login**:
  - Private CLI setup (`npm run setup-admin`) generates an `otplib` TOTP secret, renders a terminal QR code using `qrcode`, encrypts the secret with AES-256-GCM, and prints 8 single-use offline recovery codes.
  - No signup page, no multiple users, no password reset.
  - Replay attack prevention (`lastUsedStep` tracking), login rate limiting, temporary lockout, and 24-hour HTTP-only JWT cookies.
- **Network & Geo Enrichment**:
  - Trusted-proxy IP extraction, masked IPv4 (`/24`) and IPv6 (`/48`) storage, GeoIP (`geoip-lite`) + IPinfo enrichment with 6-hour in-memory caching, VPN/proxy/hosting indicators, and bot filtering.
- **Privacy-First Device & Activity Tracking**:
  - Zero persistent device fingerprinting.
  - Automatic SPA navigation tracking (`pushState`, `replaceState`, `popstate`, `hashchange`).
  - 30-second heartbeats while page is visible; sessions automatically marked `inactive` after 90 seconds of silence.
  - Strips sensitive query parameters (`token`, `password`, `otp`, `email`, `phone`, `jwt`, etc.) before recording URLs.
  - Respects `Do Not Track` and exposes `window.ProjectPulse.optOut()` / `optIn()` / `setConsent(bool)` and `window.ProjectPulse.trackDemo(name, meta)`.
  - Timestamps stored in UTC and displayed in IST (`Asia/Kolkata`).
  - MongoDB TTL indexes automatically expire raw sessions and events after 30 days.

---

## Local Development Setup

### 1. Backend Setup

```bash
cd backend
cp .env.example .env
# Edit backend/.env with your MONGODB_URI, JWT_SECRET, TOTP_ENCRYPTION_KEY, etc.
npm install
```

Initialize the single administrator Google Authenticator secret privately from your terminal:

```bash
npm run setup-admin
```

Scan the printed QR code in Google Authenticator and save the 8 offline recovery codes somewhere safe. (To rotate the secret later, run `npm run setup-admin -- --reset`.)

Start the backend:

```bash
npm run dev
```

### 2. Frontend Setup

```bash
cd frontend
cp .env.example .env
# Ensure VITE_API_BASE_URL=http://localhost:5000
npm install
npm run dev
```

Open `http://localhost:5173/login` and enter the 6-digit code from Google Authenticator.

---

## Integrating `tracker.js` into Existing Projects

Only add one `<script>` tag to the frontend HTML of each existing application (no backend edits needed). Replace `https://your-backend-domain.com` with your deployed Render backend URL:

- **Digital Mandi** (`https://digital-mandi-vaibhav.vercel.app/`):
  ```html
  <script src="https://backend-flax-sigma-33.vercel.app/tracker.js" data-project="mandi" defer></script>
  ```
- **Smart Bus Booking System** (`https://bus-bookings-project.vercel.app/`):
  ```html
  <script src="https://backend-flax-sigma-33.vercel.app/tracker.js" data-project="bus" defer></script>
  ```
- **Studifyo** (`https://studifyo.vercel.app/dashboard`):
  ```html
  <script src="https://backend-flax-sigma-33.vercel.app/tracker.js" data-project="studifyo" defer></script>
  ```
- **Link Shortener** (`https://linkshortner-vaibhav.vercel.app/`):
  ```html
  <script src="https://backend-flax-sigma-33.vercel.app/tracker.js" data-project="linkshortner" defer></script>
  ```
- **Student Management System** (`https://student-management-system-vaibhav.vercel.app/students`):
  ```html
  <script src="https://backend-flax-sigma-33.vercel.app/tracker.js" data-project="student" defer></script>
  ```
- **E-Commerce Sales Analytics** (`https://ecommerce-sales-analytics-dashboard-ten.vercel.app/`):
  ```html
  <script src="https://backend-flax-sigma-33.vercel.app/tracker.js" data-project="ecommerce" defer></script>
  ```
- **Developer Portfolio** (`https://vaibhav-verma-portfolio.netlify.app/`):
  ```html
  <script src="https://backend-flax-sigma-33.vercel.app/tracker.js" data-project="portfolio" defer></script>
  ```

### Tracking Approved Clicks & Demo Events (Optional)

Add `data-pulse-click` or `data-pulse-demo` attributes to safe UI buttons, or call the global helper:

```html
<button data-pulse-click="search_buses" data-pulse-label="Search Buses">Search</button>
<button data-pulse-demo="fare_calculator">Try Fare Demo</button>
```

```js
window.ProjectPulse?.trackDemo('live_mandi_rates', { crop: 'wheat' });
```

---

## Deployment Guide

### 1. MongoDB Atlas
1. Create a free M0 cluster on MongoDB Atlas.
2. Create a database user and allow Render outbound access (or `0.0.0.0/0` with strong credentials).
3. Copy the connection string into `MONGODB_URI`.

### 2. Backend on Render (Persistent Server + WebSockets) or Vercel (Serverless + Polling)

#### Option A: Render (Recommended for live WebSockets)
1. Create a new **Web Service** on Render pointing to the `backend` root directory.
2. Build Command: `npm install`
3. Start Command: `npm start`
4. Set environment variables:
   - `NODE_ENV=production`
   - `TRUST_PROXY=1`
   - `MONGODB_URI=<your-atlas-uri>`
   - `JWT_SECRET=<32+-char-secret>`
   - `TOTP_ENCRYPTION_KEY=<32+-char-key>`
   - `IPINFO_TOKEN=<optional-ipinfo-token>`
   - `DASHBOARD_ORIGINS=https://<your-vercel-app>.vercel.app`
   - `TRACKER_ORIGINS=https://<mandi-domain>,https://<bus-domain>,https://<student-domain>`
   - `COOKIE_SECURE=true`
   - `COOKIE_SAMESITE=none`
5. Run `npm run setup-admin` once from your local machine pointing to the same `MONGODB_URI` & `TOTP_ENCRYPTION_KEY` (or via Render Shell) so the QR code is never exposed over a public URL.

#### Option B: Vercel Serverless (with Automatic Frontend Polling Fallback)
1. Import the repository on Vercel and set **Root Directory** to `backend` (uses `backend/vercel.json` and `backend/api/index.js`).
2. Set the same production environment variables listed above in Vercel Project Settings (`MONGODB_URI`, `JWT_SECRET`, `TOTP_ENCRYPTION_KEY`, `DASHBOARD_ORIGINS`, `TRACKER_ORIGINS`, `COOKIE_SECURE=true`, `COOKIE_SAMESITE=none`).
3. Ensure MongoDB Atlas **Network Access** allows `0.0.0.0/0` so Vercel Serverless Functions can connect.
4. Run `npm run setup-admin` once locally against the same `MONGODB_URI` & `TOTP_ENCRYPTION_KEY` to seed the admin TOTP record.
5. Set `VITE_API_BASE_URL=https://<your-vercel-backend>.vercel.app` on the `frontend` Vercel project. The frontend automatically detects `"realtime": "polling"` from `/api/health` and switches to REST polling.

### 3. Frontend on Vercel
1. Import the repository on Vercel and set the Root Directory to `frontend`.
2. Framework Preset: **Vite**.
3. Set Environment Variable:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`
4. Deploy (`frontend/vercel.json` handles SPA routing automatically).
