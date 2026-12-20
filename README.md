<div align="center">

<img src="docs/images/agrivision-banner.png" width="100%" alt="AgriVision Banner"/>

<br>

# 🌱 AgriVision

### 🚜 Smart Agriculture & Direct Market Platform

### **Grow Smarter • Sell Better • Earn More**

<br>

![Version](https://img.shields.io/badge/Version-3.0.0-079B70?style=for-the-badge)
![React](https://img.shields.io/badge/React-Frontend-61DAFB?style=for-the-badge&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-Build_Tool-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.x-3776AB?style=for-the-badge&logo=python&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-Database-003B57?style=for-the-badge&logo=sqlite&logoColor=white)

<br>

> 🌾 **Empowering farmers with AI, market intelligence and modern digital technology.**

</div>

---

# 🌾 About AgriVision

**AgriVision** is a modern smart agriculture platform designed to help farmers manage farming information, understand agricultural markets, sell products directly, purchase farming products and receive AI-powered farming assistance.

It combines:

### 🌱 Agriculture + 🤖 Artificial Intelligence + 📊 Market Intelligence + 🛒 Digital Marketplace

into one powerful platform.

---

# 🎯 Our Mission

Our goal is simple:

> **Use technology to help farmers make smarter decisions and earn more.**

AgriVision aims to provide farmers with easy access to:

- 📊 Market prices
- 🌾 Farming information
- 🤖 AI assistance
- 🛒 Agricultural marketplace
- 📍 Location-based services
- 📦 Order management
- 🛍️ Agricultural products

---

# 🖥️ AgriVision Preview

<div align="center">

### 🏠 Smart Farmer Dashboard

<img src="docs/images/dashboard.png" width="90%" alt="AgriVision Dashboard"/>

<br><br>

### 📊 Market Intelligence

<img src="docs/images/market-intelligence.png" width="90%" alt="Market Intelligence"/>

<br><br>

### 🤖 AI Farming Assistant

<img src="docs/images/ai-assistant.png" width="90%" alt="AI Farming Assistant"/>

<br><br>

### 🛒 Farmer Marketplace

<img src="docs/images/marketplace.png" width="90%" alt="AgriVision Marketplace"/>

</div>

---

# 🚀 Powerful Features

<table>
<tr>
<td width="50%">

### 👨‍🌾 Farmer Profile

Store important farmer information including:

- Name
- Farm size
- Acreage
- State
- District
- Farming details

</td>

<td width="50%">

### 📊 Market Intelligence

Access useful agricultural market data:

- Commodity prices
- Market trends
- Price comparison
- State-wise data
- District-wise data

</td>
</tr>

<tr>
<td>

### 🤖 AI Farming Assistant

Ask agriculture-related questions and receive intelligent assistance for:

- Crops
- Farming
- Fertilizers
- Market information
- General agriculture queries

</td>

<td>

### 🛒 Farmer Marketplace

A digital platform where farmers can:

- List products
- Explore products
- Buy products
- Sell products
- Connect with the market

</td>
</tr>

<tr>
<td>

### 📍 Location-Based Services

Personalize the platform using the farmer's:

- State
- District
- Farming location
- Regional information

</td>

<td>

### 📦 Order Management

Manage agricultural transactions including:

- Orders
- Purchases
- Sales
- Order status

</td>
</tr>
</table>

---

# 🛍️ Agriculture Shop

AgriVision also provides access to farming-related products.

Farmers can explore products such as:

🌱 Seeds  
🧪 Fertilizers  
🚜 Farming equipment  
🛠️ Agricultural tools  
💧 Irrigation products  
🌾 Other farming essentials

---

# 🧩 Main Modules

```text
AgriVision
│
├── 🔐 Authentication
│
├── 👨‍🌾 Farmer Management
│
├── 📊 Market Intelligence
│
├── 🤖 AI Farming Assistant
│
├── 🛒 Marketplace
│
├── 🛍️ Agriculture Shop
│
├── 📦 Order Management
│
└── 📍 Location-Based Services
```

---

## 🚀 Version 3.0.0 Highlights

- **Four Role-Based Dashboards:** Dedicated portals for **Farmer**, **Buyer/Customer**, **Dealer/Shopkeeper**, and **Admin** with independent sidebar and content scrolling and responsive mobile/tablet/desktop layouts.
- **14 Indian UI Languages & State-Based Regional Mapping:** Centralized localization across English, Hindi, Marathi, Gujarati, Bengali, Kannada, Telugu, Tamil, Punjabi, Odia, Urdu, Malayalam, Assamese, and Nepali, with automatic state-to-language recommendations during registration and profile persistence.
- **AgriGuide AI & Crop Doctor:** Multilingual agricultural chat assistant (text + browser Web Speech API voice input/playback where supported) and Crop Doctor image diagnostics.
- **Direct Marketplace, Live Order Tracking & UPI Payments:** Harvest listings, buyer offers/negotiations, dealer input store, low-stock and discount management, real-time order tracking, and Razorpay/UPI payment flows.
- **Email OTP & Auth:** Email-only OTP registration verification, JWT + RBAC protection, optional Google OAuth, and optional standalone phone OTP endpoints.

---

## 🛠️ Local Development Setup

### 1. Backend (FastAPI)

```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate
# macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --host 127.0.0.1 --port 8001
```

- Health check: `http://127.0.0.1:8001/health`
- Interactive API docs: `http://127.0.0.1:8001/docs`

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

- Local app URL: `http://localhost:5173` (proxies `/api` and `/uploads` to `http://127.0.0.1:8001`).

---

## ✅ Testing & Verification

```bash
# Backend test suite (recommended with an isolated test DB)
cd backend
python -m pytest tests/ -v --tb=short

# Frontend type-checking, linting, and production build
cd frontend
npx tsc -b
npm run lint
npm run build
```

---

## ☁️ Production Deployment Notes (Railway + Vercel)

### Backend on Railway
- Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Required environment variables:
  - `APP_ENV=production`
  - `SECRET_KEY` and `OTP_SECRET_KEY` (32+ char random secrets)
  - `DATABASE_URL` (PostgreSQL recommended; local SQLite is ephemeral across container restarts)
  - `SMS_PROVIDER=disabled` (or a configured provider such as `twilio`/`msg91`/`fast2sms`; startup rejects `mock`/`console` in production)
  - `EMAIL_PROVIDER=resend` (with `RESEND_API_KEY` / `RESEND_FROM_EMAIL`) or SMTP credentials
  - `FRONTEND_ORIGIN=https://<your-vercel-app>.vercel.app` (or `FRONTEND_ORIGINS` comma-separated)
  - `DEMO_MODE=False`, `ENABLE_TEST_PAYMENTS=False`, `SEED_DATABASE=false` (after initial database seed)
- Persistent media: attach a Railway Volume for `UPLOAD_DIR` or configure object storage (`VERCEL_BLOB_READ_WRITE_TOKEN` / Cloudinary).

### Frontend on Vercel
- Root directory: `frontend` (includes `frontend/vercel.json` SPA rewrite)
- Build command: `npm run build` | Output directory: `dist`
- Environment variables:
  - `VITE_API_URL=https://<your-railway-backend>.up.railway.app`
  - `VITE_GOOGLE_CLIENT_ID=<your-google-oauth-client-id>` (optional)


