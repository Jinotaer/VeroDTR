"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQ_ITEMS = [
  {
    q: "Does VeroDTR export official Civil Service Form No. 48 (CSC Form 48)?",
    a: "Yes. Students and coordinators can export a print-ready CSC Form 48 PDF or styled Excel (.xlsx) with live SUM formulas in one click—complete with AM/PM splits, undertime math, a scannable SHA-256 QR code, and a clean signature line for the student's on-site supervisor.",
  },
  {
    q: "How does the QR code DTR verification prevent tampering?",
    a: "Every exported DTR creates a cryptographic SHA-256 snapshot of the student's exact attendance logs and embeds a scannable QR code. Scanning it opens a public /verify page that compares the printed record against live database logs.",
  },
  {
    q: "How do shift guardrails and watermarked attendance photo proofs work?",
    a: "Students configure their host company's morning and afternoon shift schedule so Live 1-Tap punches only open during valid windows. Each shift requires a live camera (or uploaded) photo that VeroDTR automatically watermarks with the student ID, exact date/time, GPS coordinates, and a SHA-256 integrity hash.",
  },
  {
    q: "How do Narrative Report submission bins work?",
    a: "Coordinators create deadline-tracked submission bins scoped to their OJT cohorts. Enrolled students receive instant bell notifications, can attach up to 10 files (PDF, DOC, DOCX, TXT, or images) with draft auto-save, preview files in-system, and Turn In or Unsubmit before grading.",
  },
  {
    q: "Can coordinators read narrative reports without downloading them first?",
    a: "Yes. Clicking Review opens a full-height inline document viewer with multi-file switcher tabs that renders PDF, DOCX, TXT, and image files directly inside the browser alongside a sticky grading and feedback panel.",
  },
];

export function LandingFaq() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="divide-y divide-slate-200/80 border-y border-slate-200/80">
      {FAQ_ITEMS.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q} className="py-4">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              className="w-full flex items-center justify-between gap-4 text-left"
            >
              <span className="text-sm font-semibold text-slate-900">{item.q}</span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                  isOpen ? "rotate-180 text-blue-600" : ""
                }`}
              />
            </button>
            {isOpen && (
              <p className="mt-2.5 text-sm text-slate-600 leading-relaxed pr-6">{item.a}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
