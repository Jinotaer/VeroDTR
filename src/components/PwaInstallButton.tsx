"use client";

import React, { useEffect, useState } from "react";
import { Download, Smartphone, Share, MoreVertical, Monitor, CheckCircle2, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaInstallButtonProps {
  variant?: "hero" | "banner";
}

export function PwaInstallButton({ variant = "hero" }: PwaInstallButtonProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      // @ts-expect-error Safari standalone flag
      Boolean(window.navigator.standalone);
    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setHelpOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  async function handleClick() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
      return;
    }
    setHelpOpen(true);
  }

  if (isInstalled) {
    return (
      <span
        className={`inline-flex items-center gap-2 rounded-full font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 ${
          variant === "banner" ? "px-5 py-3 text-sm" : "px-5 py-2.5 text-sm"
        }`}
      >
        <CheckCircle2 className="w-4 h-4" />
        App Installed
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === "banner"
            ? "inline-flex items-center gap-2 px-6 py-3 rounded-full bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition shadow-sm"
            : "inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 transition shadow-[0_6px_20px_rgba(37,99,235,0.32)]"
        }
      >
        <Download className="w-4 h-4" />
        Download App
      </button>

      {helpOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setHelpOpen(false)}
        >
          <div
            className="max-w-md w-full rounded-2xl bg-white border border-slate-200/80 shadow-2xl p-6 text-left space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-semibold text-slate-950">Install VeroDTR App</h3>
                  <p className="text-xs text-slate-500">
                    Add VeroDTR to your home screen for 1-tap attendance.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-slate-600">
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 space-y-1">
                <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <MoreVertical className="w-3.5 h-3.5 text-blue-600" />
                  Android (Chrome / Edge)
                </div>
                <p>
                  Tap the browser menu (<strong>⋮</strong>) at the top right, then select{" "}
                  <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 space-y-1">
                <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <Share className="w-3.5 h-3.5 text-blue-600" />
                  iPhone / iPad (Safari)
                </div>
                <p>
                  Tap the <strong>Share</strong> icon at the bottom of Safari, scroll down, and tap{" "}
                  <strong>Add to Home Screen</strong>.
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 space-y-1">
                <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <Monitor className="w-3.5 h-3.5 text-blue-600" />
                  Desktop (Chrome / Edge)
                </div>
                <p>
                  Click the <strong>Install</strong> icon on the right side of the browser address
                  bar to launch VeroDTR as a standalone app.
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
