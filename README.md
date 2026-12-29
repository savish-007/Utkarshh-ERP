# StageTrack ERP — College Theater Club Attendance System

Full-stack college theater club attendance ERP built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma + SQLite**, **Leaflet**, **qrcode**, and **html5-qrcode**.

## Club Roles (Departments)
Selected during registration and reflected on member profiles, QR ID passes, Head rosters, and ERP CSV reports:
- **Set**
- **Property**
- **Costume**
- **Makeup**
- **Instruments**
- **Social Media**

## Key Features
- **Separate Head & Member Portals** with signed `httpOnly` cookie sessions (`scrypt` password hashing).
- **Unique Scannable QR Code per Member** (downloadable PNG, print-ready ID pass, Head view/regenerate controls).
- **Area Mapping & Geofencing** using Leaflet + OpenStreetMap + Haversine distance verification (plus an offline **Zone Radar** mode).
- **Strict Practice-Area Check-In**: QR scans are blocked server-side when a member is outside the configured building radius.
- **Automatic Exit Logout**: Moving outside the practice building radius automatically logs the member out (`AUTO_LOGGED_OUT`) and records an audit event.
- **Head-Controlled Logout System**: Manual single-member checkout, QR exit scan toggle, bulk "Log Out All Active", and end-session checkout.
- **ERP Reports & CSV Export** with session, role, and status filters plus full geofence audit trail.

## Quick Setup
```bash
cd "D:\Projects\Utkarsh"
npm install
npm run db:push
npm run db:seed
npm run dev
```

## Demo Accounts (Password: `demo1234`)
- **Main Head:** `head@stagetrack.edu` (Invite code for registering new Heads: `STAGEHEAD2026`)
- **Set Head:** `sethead@stagetrack.edu`
- **Members:**
  - `set@stagetrack.edu`, `set2@stagetrack.edu` (Set)
  - `property@stagetrack.edu`, `property2@stagetrack.edu` (Property)
  - `costume@stagetrack.edu`, `costume2@stagetrack.edu` (Costume)
  - `makeup@stagetrack.edu` (Makeup)
  - `instruments@stagetrack.edu`, `instruments2@stagetrack.edu` (Instruments)
  - `social@stagetrack.edu` (Social Media)
