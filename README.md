<div align="center">

<img src="./public/brand/verodtr-app-icon.svg" alt="VeroDTR Logo" width="84" height="84" />

# VeroDTR

**Verified OJT Monitoring, Watermarked Attendance, CSC Form 48 DTR Exports & Narrative Report Management.**

[![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vitest](https://img.shields.io/badge/Tests-Vitest-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)

[Features](#features) · [Quickstart](#quickstart) · [Demo Accounts](#demo-accounts) · [Architecture](#architecture) · [Scripts & Testing](#scripts--testing)

</div>

---

## Overview

**VeroDTR** is a full-stack, multi-role On-the-Job Training (OJT) monitoring platform built for universities, host companies, and interns. It replaces manual logbooks and unverified spreadsheet DTRs with **auto-watermarked photo attendance proof**, **official Civil Service Form No. 48 (CSC Form 48) PDF/Excel exports**, **cryptographic SHA-256 QR verification**, and **Google Classroom-style narrative report submission bins**.

## Features

### Student Portal (`/student`)
- **Live Analytics Dashboard:** Interactive daily hours bar chart, OJT completion donut chart, rendered vs. remaining hours, and pace-based projected finish date.
- **Watermarked Attendance Proof:** 4-punch daily logging (`AM In`, `AM Out`, `PM In`, `PM Out`) with live camera capture (plus image upload fallback) that automatically burns the student ID, exact timestamp, GPS coordinates, and a `LIVE CAMERA` / `UPLOADED FILE` trust badge onto the image alongside a SHA-256 integrity hash.
- **One-Click Official DTR Exports:** Generates print-ready **CSC Form 48** and **School Summary** reports in both **PDF** (with embedded supervisor signature and QR code) and **Excel (`.xlsx`)** with live `SUM` formulas.
- **Classroom-Style Narrative Reports:** View coordinator-assigned submission bins, attach `.pdf`, `.docx`, or `.txt` files, Turn In / Unsubmit before grading, and exchange private comments.
- **Pre-OJT Compliance Documents:** Upload and track approval status of MOA, Endorsement Letter, Waiver, Medical Certificate, and Evaluation Forms.

### Supervisor Portal (`/supervisor`)
- **Attendance Approval Queue:** Review student shift logs and inspect full-resolution watermarked photo proofs before approving or flagging entries.
- **Digital Signature Pad:** Draw and save a transparent PNG signature that is automatically embedded into verified CSC Form 48 PDF exports.
- **Assigned Interns Directory:** Monitor rendered hours, attendance consistency, and shift status across assigned trainees.

### Coordinator Portal (`/coordinator`)
- **Cohort Analytics:** Track enrolled interns, average cohort completion, report review status breakdown, and verifiable DTR export counts.
- **Narrative Report Submission Bins:** Create deadline-tracked submission bins (triggering instant notifications to all enrolled students), monitor Turned In / Missing / Graded counts, and close submissions.
- **Full-Page Inline Document Reviewer:** Read submitted `.pdf`, `.docx`, and `.txt` files directly inside the browser alongside a dedicated grading, status, and feedback panel.
- **DTR QR Audit Trail (`/coordinator/audit` & `/verify/[code]`):** Every exported DTR generates a cryptographic SHA-256 snapshot verifiable by scanning its embedded QR code—detecting any post-export tampering against live database records.

---

## Architecture

```mermaid
flowchart LR
    subgraph Portals["Next.js 15 App Router"]
        S["Student Portal<br/>/student/*"]
        H["Supervisor Portal<br/>/supervisor/*"]
        C["Coordinator Portal<br/>/coordinator/*"]
        V["Public QR Verify<br/>/verify/[code]"]
    end

    subgraph API["Route Handlers (/api/*)"]
        AUTH["JWT Auth (jose + bcryptjs)"]
        ATT["Attendance & Watermark"]
        DTR["CSC48 PDF / Excel + QR"]
        ACT["Submission Bins & Notifications"]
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
| Styling & UI | Tailwind CSS, shadcn/ui, Lucide Icons, Recharts |
| Database & ORM | SQLite (`prisma/dev.db`), Prisma 6 |
| Auth & Validation | HTTP-only JWT cookies (`jose`), `bcryptjs`, `zod` |
| Exports & Verification | `jspdf`, `jspdf-autotable`, `exceljs`, `qrcode`, Node `crypto` (SHA-256) |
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
```

> [!IMPORTANT]
> Always replace `JWT_SECRET` with a cryptographically random value before deploying to production.

### 3. Initialize and seed the database

```bash
npm run db:setup
```

This generates the Prisma client, pushes the schema to SQLite, and seeds sample interns, attendance records, submission bins, compliance documents, and demo accounts.

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Demo Accounts

> [!TIP]
> You can sign in with one click using the quick-fill demo buttons on the `/login` page.

| Role | Name | Email | Password |
| --- | --- | --- | --- |
| **Student** | Juan Dela Cruz | `student@ojt.edu` | `password123` |
| **Supervisor** | Engr. Marco Villanueva | `supervisor@company.com` | `password123` |
| **Coordinator** | Prof. Elena Reyes | `coordinator@ojt.edu` | `password123` |

---

## Project Structure

```text
├── prisma/
│   ├── schema.prisma          # Database models (User, AttendanceLog, DtrExport, Activity, etc.)
│   └── seed.ts                # Demo data seeder
├── public/
│   ├── brand/                 # VeroDTR Wing-V SVG/PNG brand kit & PWA icons
│   ├── favicon.ico
│   └── favicon.svg
├── src/
│   ├── app/
│   │   ├── api/               # REST route handlers (auth, attendance, dtr, activities, verify)
│   │   ├── coordinator/       # Coordinator portal pages & inline report reviewer
│   │   ├── student/           # Student portal pages (overview, attendance, reports, compliance)
│   │   ├── supervisor/        # Supervisor portal pages (approvals, interns, signature pad)
│   │   ├── verify/[code]/     # Public SHA-256 QR verification page
│   │   ├── login/ & register/ # Auth pages
│   │   └── page.tsx           # VeroDTR landing page
│   ├── components/            # AppShell, BrandLogo, HeroGadgetShowcase, charts, modals, shadcn/ui
│   └── lib/                   # Auth, hours math, CSC48 PDF/Excel builders, SHA-256 verification
└── tests/                     # Vitest unit & integration tests
```

---

## Scripts & Testing

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server on port `3000` |
| `npm run build` | Build production bundle |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint checks |
| `npm test` | Run Vitest test suite (`hours`, `verification`, `exports`, `activities`) |
| `npm run db:push` | Sync Prisma schema to SQLite |
| `npm run db:seed` | Re-run the database seeder |
| `npm run db:setup` | Generate client, push schema, and seed in one step |

> [!NOTE]
> To run a production build verification while `npm run dev` is already running without colliding with `.next`, pass `NEXT_DIST_DIR=.next-verify npm run build`.
