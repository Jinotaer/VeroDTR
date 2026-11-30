"use client";

import React, { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "verodtr-pwa-install-dismissed";
const SPLASH_KEY = "verodtr-pwa-splash-shown";

export function PwaRegistrar() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [showSplash, setShowSplash] = useState(false);
  const [splashFading, setSplashFading] = useState(false);

  useEffect(() => {
    // Show brief branded splash screen on standalone PWA cold launch
    if (typeof window !== "undefined") {
      const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        // @ts-expect-error Safari standalone flag
        Boolean(window.navigator.standalone);
      if (isStandalone && sessionStorage.getItem(SPLASH_KEY) !== "1") {
        sessionStorage.setItem(SPLASH_KEY, "1");
        setShowSplash(true);
        const fadeTimer = setTimeout(() => setSplashFading(true), 650);
        const hideTimer = setTimeout(() => setShowSplash(false), 950);
        return () => {
          clearTimeout(fadeTimer);
          clearTimeout(hideTimer);
        };
      }
    }
  }, []);

  useEffect(() => {
    // Register Service Worker & check for updates
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {
          // Ignore registration errors in unsupported contexts
        });
    }

    // Listen for install prompt (Chrome/Edge/Android)
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      if (sessionStorage.getItem(DISMISS_KEY) === "1") return;
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setVisible(true);
    };

    const onAppInstalled = () => {
      setVisible(false);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  async function handleInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setVisible(false);
      setDeferredPrompt(null);
    }
  }

  function handleDismiss() {
    sessionStorage.setItem(DISMISS_KEY, "1");
    setVisible(false);
  }

  return (
    <>
      {showSplash && (
        <div
          className={`fixed inset-0 z-[200] bg-white flex flex-col items-center justify-center gap-4 transition-opacity duration-300 ${
            splashFading ? "opacity-0 pointer-events-none" : "opacity-100"
          }`}
        >
          <img
            src="/brand/icon-512.png?v=3"
            alt="VeroDTR"
            className="w-24 h-24 rounded-[24px] shadow-[0_14px_34px_rgba(37,99,235,0.22)]"
          />
          <span className="text-xl font-bold tracking-tight text-slate-950">VeroDTR</span>
        </div>
      )}

      {visible && deferredPrompt && (
        <div className="fixed bottom-5 left-5 z-[90] flex items-center gap-2 rounded-full bg-white pl-3.5 pr-2 py-2 shadow-[0_12px_32px_rgba(15,23,42,0.16)] border border-slate-200/80 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 hover:text-blue-700 transition"
          >
            <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Download className="w-3.5 h-3.5" />
            </span>
            Install VeroDTR App
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install prompt"
            className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
