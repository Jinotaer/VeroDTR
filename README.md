<div align="center">

<img src="./public/brand/verodtr-app-icon.svg" alt="VeroDTR Logo" width="84" height="84" />

# VeroDTR

**Verified OJT Monitoring, Live Watermarked Attendance, CSC Form 48 DTR Exports & Narrative Report Management.**

[![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vitest](https://img.shields.io/badge/Tests-Vitest-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)

[Features](#features) · [Architecture](#architecture) · [Quickstart](#quickstart) · [Project Structure](#project-structure) · [Scripts & Testing](#scripts--testing)

</div>

---

## Overview

**VeroDTR** is a full-stack On-the-Job Training (OJT) monitoring platform built for universities, OJT coordinators, and student interns. It replaces manual logbooks and unverified spreadsheet DTRs with **server-locked 1-tap watermarked attendance**, **customizable AM/PM shift guardrails**, **official Civil Service Form No. 48 (CSC Form 48) PDF/Excel exports**, **cryptographic SHA-256 QR verification**, **OJT cohort management**, and **multi-file narrative report submission bins with an in-system document viewer**.

---

## Features

### Student Portal (`/student`)
- **Live Analytics Dashboard:** Interactive daily hours bar chart, OJT completion donut chart, rendered vs. remaining hours, and pace-based projected finish date.
- **Custom AM/PM Shift Schedule & Punch-Window Guardrails:** Configure host-company morning (`AM In`/`AM Out`) and afternoon (`PM In`/`PM Out`) shift hours with quick presets; live 1-tap punches only open during valid shift windows to prevent accidental off-hours entries, while missed or offline shifts route through flagged **Manual Correction** requests.
- **Watermarked Attendance Proof:** 4-punch daily logging with live camera capture (plus image upload fallback) that burns the student ID, timestamp, GPS coordinates, and a `LIVE CAMERA` / `UPLOADED FILE` trust badge onto the proof image alongside a SHA-256 integrity hash.
- **Official Verifiable DTR Exports:** Generates print-ready **CSC Form 48** and **School Summary** reports in **PDF** (with embedded coordinator digital signature and QR code) and **Excel (`.xlsx`)** with live `SUM` formulas.
- **Multi-File Narrative Reports & In-System Viewer:** Attach up to 10 files (`.pdf`, `.doc`, `.docx`, `.txt`, `.png`, `.jpg`, `.jpeg`, `.webp`) per submission bin, preview files directly in a full-screen dark lightbox with zoom and multi-file navigation, and keep unsubmitted draft files persisted across reloads via IndexedDB.
- **Pre-OJT Compliance Documents & Cohort Invites:** Upload MOA, Endorsement Letter, Resume, Medical Certificate, and Consent forms, and join OJT cohorts via `/join/[code]` links or dashboard invitation banners.

### Coordinator Portal (`/coordinator`)
- **Overview & Cohort Analytics:** Track enrolled interns, average completion rate, pending narrative reports, and verifiable DTR export counts.
- **OJT Cohorts & Student Invitations (`/coordinator/cohorts`):** Create course/term cohorts with target OJT hours, invite students by live search or email, and share one-click `/join/[code]` enrollment links.
- **Attendance Approvals & Digital Signature (`/coordinator/attendance`):** Review `LIVE PUNCH` vs. flagged `MANUAL ENTRY` logs, inspect full-resolution watermarked proofs, bulk-approve verified live shifts, and draw/save a transparent PNG coordinator signature for official DTR exports.
- **Submission Bins & Inline Multi-File Reviewer (`/coordinator/reports`):** Post deadline-tracked submission bins scoped to cohorts, switch between all files attached by a student inside a full-height inline reader (PDF, DOCX, TXT, and images), and assign grades, status, and feedback.
- **DTR QR Audit Trail (`/coordinator/audit` & `/verify/[code]`):** Every exported DTR generates a cryptographic SHA-256 snapshot verifiable by scanning its embedded QR code—detecting any post-export tampering against live database records.

### Authentication & Account Recovery
- **Email/Password + Google OAuth 2.0:** Standard OAuth 2.0 sign-in on `/login` alongside role-aware registration on `/register`.
- **3-Step Password Reset (`/forgot-password`):** Time-limited 6-digit verification codes delivered via Gmail SMTP (`nodemailer`) with automatic local console fallback in development.

---

## Architecture

```mermaid
flowchart LR
    subgraph Portals["Next.js 15 App Router"]
        S["Student Portal<br/>/student/*"]
        C["Coordinator Portal<br/>/coordinator/*"]
        J["Cohort Join & Auth<br/>/login · /register · /join/[code]"]
        V["Public QR Verify<br/>/verify/[code]"]
    end

    subgraph API["Route Handlers (/api/*)"]
        AUTH["JWT Auth · Google OAuth · SMTP Reset"]
        ATT["Attendance · Shift Guardrails · Watermark"]
        DTR["CSC48 PDF / Excel + SHA-256 QR"]
        ACT["Cohorts · Submission Bins · Notifications"]
    end

    DB[("SQLite via Prisma 6")]
    FS[("Local File Storage<br/>/uploads")]

    Portals --> API
    API --> DB
    API --> FS
```

### Tech Stack
| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 (App Router), React 19, TypeScript 5.8 |
| Styling & UI | Tailwind CSS 3.4, shadcn/ui, Lucide Icons, Recharts |
| Database & ORM | SQLite (`prisma/dev.db`), Prisma 6 |
| Auth & Email | HTTP-only JWT cookies (`jose`), `bcryptjs`, Google OAuth 2.0, `nodemailer`, `zod` |
| Exports & Verification | `jspdf`, `jspdf-autotable`, `exceljs`, `jszip`, `qrcode`, Node `crypto` (SHA-256) |
| Testing | Vitest 3 |

---

## Quickstart

### Prerequisites
- **Node.js** 20+ and **npm** 10+

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create a `.env` file in the project root:

```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="replace-with-a-long-random-secret"
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# Optional: Google OAuth 2.0 (Sign in with Google on /login)
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""

# Optional: Gmail SMTP (Forgot Password verification emails; falls back to server console in dev)
GMAIL_USER=""
GMAIL_APP_PASSWORD=""
```

> [!IMPORTANT]
> Always replace `JWT_SECRET` with a cryptographically random value before deploying to production.

### 3. Initialize the database

```bash
npx prisma generate && npx prisma db push
```

*(Optional)* If you want to populate sample development data, run `npm run db:seed`.

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), register an **OJT Coordinator** account to create your first OJT Cohort, and invite **Student** accounts via email or shareable `/join/[code]` link.

---

## Project Structure

```text
├── prisma/
│   ├── schema.prisma          # User, StudentProfile, OjtCohort, AttendanceLog, NarrativeReport, ReportAttachment, etc.
│   └── seed.ts                # Optional development seeder
├── public/
│   ├── brand/                 # VeroDTR Wing-V SVG/PNG brand kit & PWA icons
│   ├── favicon.ico
│   └── favicon.svg
├── src/
│   ├── app/
│   │   ├── api/               # Route handlers (auth, google oauth, attendance, schedule, cohorts, dtr, activities, reports, verify)
│   │   ├── coordinator/       # Coordinator portal (overview, cohorts, students, attendance, reports, compliance, audit)
│   │   ├── student/           # Student portal (overview, attendance, reports, compliance)
│   │   ├── join/[code]/       # Shareable cohort enrollment page
│   │   ├── verify/[code]/     # Public SHA-256 DTR QR verification page
│   │   ├── login/, register/, forgot-password/
│   │   └── page.tsx           # VeroDTR landing page
│   ├── components/            # AppShell, BrandLogo, HeroGadgetShowcase, dashboards, toast, shadcn/ui
│   └── lib/                   # Auth, hours math, shift schedule guardrails, cohorts, mailer, draftFilesDb, CSC48 exports
└── tests/                     # Vitest test suites (activities, cohorts, exports, hours, schedule, verification)
```

---

## Scripts & Testing

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server on port `3000` |
| `npm run build` | Build production bundle |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint checks |
| `npm test` | Run Vitest suite (`activities`, `cohorts`, `exports`, `hours`, `schedule`, `verification`) |
| `npm run db:push` | Sync Prisma schema to SQLite |
| `npm run db:seed` | Populate optional sample data |
| `npm run db:setup` | Generate client, push schema, and seed in one step |

> [!NOTE]
> To run a production build check while `npm run dev` is running without colliding with `.next`, pass `NEXT_DIST_DIR=.next-verify npm run build`.
