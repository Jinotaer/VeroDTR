"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQ_ITEMS = [
  {
    q: "Does VeroDTR export official Civil Service Form No. 48 (CSC Form 48)?",
    a: "Yes. Students and coordinators can export a print-ready CSC Form 48 PDF or styled Excel (.xlsx) with live SUM formulas in one click, complete with AM/PM splits, undertime math, and embedded supervisor digital signatures.",
  },
  {
    q: "How does the QR code DTR verification prevent tampering?",
    a: "Every exported DTR creates a cryptographic SHA-256 snapshot of the student's exact attendance logs and embeds a scannable QR code. Scanning it opens a public /verify page that compares the printed record against live database logs.",
  },
  {
    q: "How does the watermarked attendance photo proof work?",
    a: "Inside the Record Attendance modal, students can snap a live camera photo (or upload a fallback image). VeroDTR automatically burns the student ID, exact date/time, GPS coordinates, and a LIVE CAMERA or UPLOADED FILE trust badge into the photo.",
  },
  {
    q: "How do Narrative Report submission bins work?",
    a: "Just like Google Classroom: Coordinators create submission bins with due dates and instructions, all enrolled students receive an instant notification in the bell menu, and students can attach PDF/DOCX/TXT files to Turn In or Unsubmit before grading.",
  },
  {
    q: "Can coordinators read narrative reports without downloading them first?",
    a: "Yes. Clicking Review opens a dedicated full-page scrollable document viewer that renders PDF, DOCX, and TXT files right inside the browser alongside a fixed grading and feedback panel—with a one-click Download button always available.",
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
