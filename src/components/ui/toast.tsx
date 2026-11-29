"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

export type ToastVariant = "success" | "error" | "info";

interface ToastItem {
  id: string;
  variant: ToastVariant;
  message: string;
}

interface ToastContextValue {
  toast: (variant: ToastVariant, message: string) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
  showNotice: (notice: { type: "ok" | "err" | "info"; text: string } | null) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (variant: ToastVariant, message: string) => {
      if (!message?.trim()) return;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setItems((prev) => [...prev.slice(-3), { id, variant, message }]);
      const duration = variant === "error" ? 6000 : 4500;
      setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.id !== id));
      }, duration);
    },
    []
  );

  const success = useCallback((msg: string) => toast("success", msg), [toast]);
  const error = useCallback((msg: string) => toast("error", msg), [toast]);
  const info = useCallback((msg: string) => toast("info", msg), [toast]);

  const showNotice = useCallback(
    (notice: { type: "ok" | "err" | "info"; text: string } | null) => {
      if (!notice) return;
      toast(
        notice.type === "ok" ? "success" : notice.type === "err" ? "error" : "info",
        notice.text
      );
    },
    [toast]
  );

  return (
    <ToastContext.Provider value={{ toast, success, error, info, showNotice }}>
      {children}

      {/* Global Bottom-Right Toast Stack */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 w-[calc(100vw-2.5rem)] sm:w-full sm:max-w-[380px] pointer-events-none"
      >
        {items.map((item) => {
          const isSuccess = item.variant === "success";
          const isError = item.variant === "error";
          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-2xl bg-white px-4 py-3.5 border shadow-[0_14px_36px_rgba(15,23,42,0.13)] animate-in fade-in slide-in-from-bottom-3 duration-200 ${
                isSuccess
                  ? "border-emerald-200/90"
                  : isError
                  ? "border-rose-200/90"
                  : "border-blue-200/90"
              }`}
            >
              <span
                className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                  isSuccess
                    ? "bg-emerald-50 text-emerald-600"
                    : isError
                    ? "bg-rose-50 text-rose-600"
                    : "bg-blue-50 text-blue-600"
                }`}
              >
                {isSuccess ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : isError ? (
                  <AlertCircle className="w-4 h-4" />
                ) : (
                  <Info className="w-4 h-4" />
                )}
              </span>

              <p className="flex-1 text-[13px] font-medium text-slate-800 leading-snug pt-0.5">
                {item.message}
              </p>

              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="p-1 -mr-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
