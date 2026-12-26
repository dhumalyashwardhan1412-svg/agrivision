<div align="center">

<img src="docs/readme/agrivision-hero.svg" width="100%" alt="AgriVision — Smart Farming. Connected Markets. Better Decisions." />

<br />

<p>
  <a href="https://github.com/dhumalyashwardhan1412-svg/agrivision/stargazers">
    <img src="https://img.shields.io/github/stars/dhumalyashwardhan1412-svg/agrivision?style=flat-square&logo=github&label=Stars&color=0F9D6A&labelColor=0B3B2A" alt="GitHub Stars" />
  </a>
  <a href="https://github.com/dhumalyashwardhan1412-svg/agrivision/network/members">
    <img src="https://img.shields.io/github/forks/dhumalyashwardhan1412-svg/agrivision?style=flat-square&logo=github&label=Forks&color=0F9D6A&labelColor=0B3B2A" alt="GitHub Forks" />
  </a>
  <a href="https://github.com/dhumalyashwardhan1412-svg/agrivision/issues">
    <img src="https://img.shields.io/github/issues/dhumalyashwardhan1412-svg/agrivision?style=flat-square&label=Issues&color=0F9D6A&labelColor=0B3B2A" alt="Open Issues" />
  </a>
  <a href="https://github.com/dhumalyashwardhan1412-svg/agrivision/commits">
    <img src="https://img.shields.io/github/last-commit/dhumalyashwardhan1412-svg/agrivision?style=flat-square&label=Last%20Commit&color=0F9D6A&labelColor=0B3B2A" alt="Last Commit" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/React-19-0B3B2A?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-6-0B3B2A?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-8-0F9D6A?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/FastAPI-Python-0F9D6A?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/SQLAlchemy-SQLite%20%2F%20PostgreSQL-0B3B2A?style=flat-square&logo=postgresql&logoColor=white" alt="Database" />
</p>

<p>
  <a href="#overview">Overview</a> &middot;
  <a href="#key-features">Features</a> &middot;
  <a href="#screenshots">Screenshots</a> &middot;
  <a href="#system-architecture">Architecture</a> &middot;
  <a href="#installation--setup">Setup</a> &middot;
  <a href="#contributing">Contributing</a>
</p>

<img src="docs/readme/sprout-grow.gif" width="176" alt="Minimal animated illustration of a green sprout swaying gently above soil" />

</div>

---

## Introduction

**AgriVision** is a full-stack smart agriculture and direct farm-commerce platform built to connect **farmers, produce buyers, agricultural input dealers, and platform administrators** inside a single workspace.

It unifies agronomic planning, soil analysis, AI-assisted crop advisory, live APMC mandi price comparisons, direct harvest trading, input supply management, and regional-language accessibility—engineered with a **React + TypeScript + Vite** frontend and a **FastAPI + SQLAlchemy** backend.

---

## Overview

<div align="center">

<a href="https://github.com/dhumalyashwardhan1412-svg/agrivision">
  <img src="https://github-stats-extended.vercel.app/api/pin/?username=dhumalyashwardhan1412-svg&repo=agrivision&bg_color=FFFFFF&title_color=0B3B2A&icon_color=0F9D6A&text_color=334155&border_color=D9E9E0" alt="AgriVision GitHub repository summary showing stars and forks" />
</a>

<br /><br />

<img src="https://github-readme-activity-graph.ashutosh-dwivedi0710.workers.dev/graph?username=dhumalyashwardhan1412-svg&bg_color=FFFFFF&color=334155&line=0F9D6A&point=0B3B2A&area=true&area_color=D9F2E4&border_color=D9E9E0&hide_border=false&custom_title=Repository%20Contribution%20Activity" width="95%" alt="Contribution activity graph for dhumalyashwardhan1412-svg" />

</div>

> **Note:** External statistics cards above are fetched live from `github-stats-extended.vercel.app` and `github-readme-activity-graph.ashutosh-dwivedi0710.workers.dev`. If either service is temporarily rate-limited or unavailable, the repository shields badges at the top remain accessible.

---

## Key Features

| Module | Capabilities |
| :--- | :--- |
| **3D Web Experience** | Cinematic scroll-driven WebGL farm intro (`/`) powered by `three` r128 shaders and a live shader-driven farm backdrop (`/home`) with low-memory, data-saver, and reduced-motion fallbacks. |
| **Authentication & Email OTP** | Email-OTP-verified registration with a 3D WebGL verification experience (`/verify-otp`), JWT + RBAC authentication, password reset, and optional Google OAuth and standalone SMS OTP endpoints. |
| **Soil Health & Land Registry** | Farm parcel management, NPK/pH soil test tracking with health grade indicators, and downloadable PDF farm reports generated via ReportLab. |
| **AI Crop Advisory & Crop Doctor** | Hybrid crop recommendations, stage-by-stage farming plans, multilingual **AgriGuide AI** chat drawer (text + browser Web Speech API voice input/playback where supported), and leaf-image screening. |
| **Profit & What-If Calculator** | Interactive cost breakdown, yield/price scenario modeling, ROI margins, and visual charts backed by the `/api/v1/profit` API. |
| **APMC Mandi Intelligence** | Live ticker, inter-mandi price comparison, commodity filtering, and 7-day trend indicators across tracked markets. |
| **Direct Marketplace & Offers** | Harvest listings with sorting/filtering, buyer requirements, price negotiation timelines, direct orders, UPI/order payment modal, and order tracking. |
| **Dealer Supplies & Rentals** | Agricultural input inventory, promotional discounts, low-stock alerts, demand insights, customer reviews, and equipment rental management. |
| **Multilingual UI & Accessibility** | State-based automatic regional language selection during registration, 14 full UI languages (plus 8 AI/voice-only regional languages), keyboard navigation, and responsive desktop/tablet/mobile layouts. |
| **Offline PWA Foundations** | IndexedDB offline storage utilities, connectivity indicator, mutation sync listener, and admin offline-sync monitoring. |

---

## User Roles

AgriVision provides four role-isolated dashboards sharing a consistent forest-green navigation shell with independent sidebar/content scrolling and collapsible desktop navigation:

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Farmer Portal (<code>/farmer</code>)</h3>
      <ul>
        <li>Manage farms, land parcels, and soil test records</li>
        <li>Explore crop recommendations and multi-stage farming plans</li>
        <li>Run Profit &amp; What-If simulations and download PDF reports</li>
        <li>Use Crop Doctor AI, AgriGuide AI, and government schemes</li>
        <li>Sell produce directly, review buyer offers, and track rentals</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Buyer Workspace (<code>/customer</code>)</h3>
      <ul>
        <li>Browse, search, filter, and sort direct-from-farm listings</li>
        <li>Post custom crop procurement requirements</li>
        <li>Negotiate directly with farmers through offer timelines</li>
        <li>Place orders and track status (Pending &rarr; Delivered)</li>
        <li>Receive real-time notifications and manage profile settings</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Dealer Workspace (<code>/shopkeeper</code>)</h3>
      <ul>
        <li>Manage agricultural input product inventory and stock levels</li>
        <li>Create and toggle promotional discounts and offers</li>
        <li>Monitor low-stock alerts and sowing demand insights</li>
        <li>Manage rental equipment fleets and store orders</li>
        <li>Review verified customer ratings and store feedback</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Admin Center (<code>/admin</code>)</h3>
      <ul>
        <li>Review user verifications and manage accounts across roles</li>
        <li>Maintain the government schemes registry and mandi prices</li>
        <li>Inspect platform-wide audit logs and user distribution</li>
        <li>Monitor offline sync queues and system telemetry</li>
        <li>Dedicated purple active navigation accent (no chatbot widget)</li>
      </ul>
    </td>
  </tr>
</table>

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 6, Vite 8, Tailwind CSS 3, React Router 7, Axios |
| **3D & Visualization** | Three.js (`three` & `three128` alias), `@react-three/fiber`, `@react-three/drei`, Framer Motion, GSAP, Recharts, Leaflet / React Leaflet, Lucide React |
| **Backend** | FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2, Python-Jose (JWT), Passlib / Bcrypt, ReportLab, Pillow |
| **AI & Messaging** | Google GenAI (`google-genai`), OpenAI SDK, SMTP / Resend email providers, optional SMS OTP providers (Twilio, MSG91, Fast2SMS) |
| **Database & Storage** | SQLite (local development default), PostgreSQL (`psycopg2-binary`, production), local `uploads/` or Vercel Blob |

---

## Screenshots

<div align="center">

### Cinematic 3D Intro (`/`) &amp; Platform Landing Page (`/home`)

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/readme/cinematic-3d-intro.png" width="100%" alt="AgriVision Cinematic 3D sunrise crop field intro" />
      <br /><sub><b>Cinematic 3D Field Intro</b> (<code>/</code>)</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/readme/landing-3d-home.png" width="100%" alt="AgriVision V5 platform landing page with animated 3D hero scene" />
      <br /><sub><b>Platform Landing Page</b> (<code>/home</code>)</sub>
    </td>
  </tr>
</table>

### Role-Based Dashboards

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/readme/farmer-dashboard.png" width="100%" alt="Farmer Dashboard showing season strip, KPIs, climate card, and crop recommendations" />
      <br /><sub><b>Farmer Dashboard</b> (<code>/farmer</code>)</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/readme/buyer-dashboard.png" width="100%" alt="Buyer Dashboard showing quick actions and order status tracker" />
      <br /><sub><b>Buyer Dashboard</b> (<code>/customer</code>)</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/readme/dealer-dashboard.png" width="100%" alt="Dealer Dashboard showing fleet metrics, quick actions, and inventory overview" />
      <br /><sub><b>Dealer Dashboard</b> (<code>/shopkeeper</code>)</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/readme/admin-dashboard.png" width="100%" alt="Admin Center with purple active accent, role distribution chart, and audit logs" />
      <br /><sub><b>Admin Center</b> (<code>/admin</code>)</sub>
    </td>
  </tr>
</table>

### AgriGuide AI Assistant (Clear Overlay &amp; Floating Language Menu)

<img src="docs/readme/agriguide-ai.png" width="88%" alt="AgriGuide AI floating right-side drawer open over a clear unblurred Farmer Dashboard" />

</div>

---

## System Architecture

```mermaid
flowchart LR
    User["Browser / Mobile PWA"] --> FE["React 19 + TypeScript + Vite<br/>(frontend/)"]
    FE -->|"REST / JWT (/api/v1)"| API["FastAPI Server<br/>(backend/app/main.py)"]

    subgraph Core["FastAPI Routers (25 modules)"]
        API --> Auth["Auth &amp; Email OTP<br/>(auth, users)"]
        API --> Agri["Agronomy &amp; Advisory<br/>(farms, soil, crops, recommendations,<br/>farming_plans, profit, reports)"]
        API --> Market["Commerce &amp; Markets<br/>(markets, marketplace, requirements,<br/>offers, orders, equipment, shops, reviews)"]
        API --> Ops["AI, Dealer &amp; Admin<br/>(ai, schemes, notifications,<br/>dealer_v3, admin_v3, moderation, offline)"]
    end

    Auth --> Mail["SMTP / Resend Email<br/>(optional SMS OTP)"]
    Ops --> AI["Google Gemini / AI Provider"]
    Core --> DB[("SQLAlchemy ORM<br/>SQLite (dev) / PostgreSQL (prod)")]
    Core --> Media["Uploads / Blob Storage"]
```

---

## Supported Languages

AgriVision maps all **28 Indian States and 8 Union Territories** to recommended regional languages during registration while preserving Hindi and English availability across every region.

### Full UI + AI / Voice Support (14 Languages)

| Code | Language | Native | Code | Language | Native |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `en` | English | English | `kn` | Kannada | ಕನ್ನಡ |
| `hi` | Hindi | हिन्दी | `ml` | Malayalam | മലയാളം |
| `mr` | Marathi | मराठी | `or` | Odia | ଓଡ଼ିଆ |
| `pa` | Punjabi | ਪੰਜਾਬੀ | `as` | Assamese | অসমীয়া |
| `gu` | Gujarati | ગુજરાતી | `ur` | Urdu | اردو |
| `bn` | Bengali | বাংলা | `ne` | Nepali | नेपाली |
| `ta` | Tamil | தமிழ் | | | |
| `te` | Telugu | తెలుగు | | | |

### Additional AI &amp; Voice-Only Regional Languages (8 Languages)

`kok` Konkani (कोंकणी) &middot; `ks` Kashmiri (کٲشُر) &middot; `doi` Dogri (डोगरी) &middot; `mni` Manipuri (ꯃꯩꯇꯩꯂꯣꯟ) &middot; `sat` Santali (ᱥᱟᱱᱛᱟᱲᱤ) &middot; `brx` Bodo (बड़ो) &middot; `lus` Mizo (Mizo ṭawng) &middot; `kha` Khasi (Ka Ktien Khasi)

> Voice input and text-to-speech rely on the browser's built-in Web Speech API and gracefully fall back with a clear notice when a native voice pack is unavailable on the user's device.

---

## Installation &amp; Setup

### Prerequisites
- **Node.js** (LTS recommended) and **npm**
- **Python 3.x**

### 1. Clone the repository

```bash
git clone https://github.com/dhumalyashwardhan1412-svg/agrivision.git
cd agrivision
```

### 2. Backend setup

```bash
cd backend
python -m venv .venv
# Windows (PowerShell):
.venv\Scripts\activate
# macOS / Linux:
# source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

### 3. Frontend setup

```bash
cd ../frontend
npm install
cp .env.example .env
```

---

## Environment Configuration

Copy each `.env.example` to `.env` and fill in your own values locally. Never commit real `.env` files, API keys, passwords, or secrets.

### Backend (`backend/.env.example`)

| Category | Variable(s) | Purpose |
| :--- | :--- | :--- |
| **Core &amp; Security** | `APP_ENV`, `SECRET_KEY`, `OTP_SECRET_KEY`, `ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES` | Runtime environment (`development` / `production`) and JWT/OTP signing secrets (32+ chars recommended). |
| **Database** | `DATABASE_URL` | Defaults to `sqlite:///./agrivision.db` locally; use PostgreSQL in production. |
| **AI Services** | `GEMINI_API_KEY`, `GROQ_API_KEY` | Optional AI keys powering AgriGuide AI and Crop Doctor. |
| **Email &amp; OTP** | `EMAIL_PROVIDER` (`smtp`, `resend`, or `mock` for dev), `SMTP_*`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Registration email OTP and password-reset delivery. |
| **SMS OTP (optional)** | `SMS_PROVIDER` (`disabled`, `mock` dev-only, `twilio`, `msg91`, `fast2sms`), `OTP_*` | Optional standalone mobile OTP verification (production startup rejects `mock`/`console`). |
| **Google OAuth &amp; CORS** | `GOOGLE_CLIENT_ID`, `BACKEND_CORS_ORIGINS`, `FRONTEND_ORIGIN`, `FRONTEND_ORIGINS` | OAuth sign-in and allowed frontend origins. |
| **Storage &amp; Flags** | `UPLOAD_DIR`, `DEMO_MODE`, `ENABLE_TEST_PAYMENTS`, `SEED_DATABASE` | Media folder and environment safety flags (disable demo/test flags in production). |

### Frontend (`frontend/.env.example`)

| Variable | Purpose |
| :--- | :--- |
| `VITE_API_URL` | Backend base URL for split/production deployments (leave unset locally to use Vite's `/api` proxy to `http://127.0.0.1:8001`). |
| `VITE_GOOGLE_CLIENT_ID` | Optional public Google OAuth 2.0 Web Client ID (never place a client secret here). |

---

## How to Run the Project

### Start Backend (Port `8001`)

```bash
cd backend
.venv\Scripts\activate
python -m uvicorn app.main:app --port 8001
```

- Health check: `http://127.0.0.1:8001/health`
- Interactive OpenAPI docs: `http://127.0.0.1:8001/docs`

### Start Frontend (Port `5173`)

```bash
cd frontend
npm run dev
```

- App URL: `http://localhost:5173` (proxies `/api` and `/uploads` to `http://127.0.0.1:8001`).

### Verification Commands

```bash
# Backend automated tests
cd backend
python -m pytest tests/ -v --tb=short

# Frontend type-check, lint, and production build
cd frontend
npx tsc -b
npm run lint
npm run build
```

---

## Roadmap

### Completed
- [x] Role-based portals for Farmer, Buyer, Dealer, and Admin
- [x] Email OTP verification with 3D WebGL interface (`/verify-otp`)
- [x] Cinematic 3D field intro (`/`) and animated landing page (`/home`)
- [x] AgriGuide AI drawer, Crop Doctor, Profit &amp; What-If Calculator, and APMC Mandi Intelligence
- [x] Direct marketplace, negotiations, order tracking, dealer inventory, and discounts
- [x] 14 full UI Indian languages + 8 AI/voice-only regional languages with state-based defaults
- [x] Responsive desktop, tablet, and mobile layouts with clear non-blurred AgriGuide overlay

### Planned
- [ ] Add a repository `LICENSE` file and formal contribution template
- [ ] Expand automated frontend end-to-end coverage in CI
- [ ] Deeper real-time weather and satellite/field telemetry integrations
- [ ] Expanded full-UI localization for remaining AI/voice-only regional languages
- [ ] Production observability and performance monitoring enhancements

---

## Contributing

Contributions, bug reports, and documentation improvements are welcome:

1. **Fork** the repository and create a feature branch from the active development branch.
2. Keep changes focused and preserve existing API contracts, authentication, and localization parity.
3. Run `python -m pytest tests/ -v --tb=short` in `backend/` and `npx tsc -b && npm run lint && npm run build` in `frontend/` before opening a pull request.
4. Never commit `.env` files, secrets, API keys, local databases, or generated build artifacts.
5. Open a **Pull Request** describing the change, motivation, and how you tested it.

---

## License &amp; Contact

- **License:** No `LICENSE` file is currently present in this repository. All rights remain reserved by the repository owner until an explicit open-source license is added.
- **Repository:** [github.com/dhumalyashwardhan1412-svg/agrivision](https://github.com/dhumalyashwardhan1412-svg/agrivision)
- **Issues &amp; Feedback:** [Open an Issue on GitHub](https://github.com/dhumalyashwardhan1412-svg/agrivision/issues)

<div align="center">
  <br />
  <sub>Built for smarter farming, connected markets, and better decisions.</sub>
</div>
