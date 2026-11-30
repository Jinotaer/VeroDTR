"use client";

import React, { useRef, useState, useEffect } from "react";
import { Camera, Upload, ShieldCheck, X, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface CapturedEvidence {
  dataUrl: string;
  type: "CAMERA" | "UPLOAD";
}

interface AttendanceEvidenceCaptureProps {
  studentLabel: string;
  value: CapturedEvidence | null;
  onChange: (val: CapturedEvidence | null) => void;
  required?: boolean;
}

function burnWatermark(
  source: HTMLVideoElement | HTMLImageElement,
  sourceWidth: number,
  sourceHeight: number,
  studentLabel: string,
  captureType: "CAMERA" | "UPLOAD",
  gpsText: string | null
): string {
  const maxWidth = 960;
  const scale = sourceWidth > maxWidth ? maxWidth / sourceWidth : 1;
  const width = Math.round(sourceWidth * scale);
  const height = Math.round(sourceHeight * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  ctx.drawImage(source, 0, 0, width, height);

  // Burn translucent verification bar at bottom of the photo
  const barHeight = Math.max(58, Math.round(height * 0.14));
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.fillRect(0, height - barHeight, width, barHeight);

  const now = new Date();
  const timestamp = now.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  const padX = Math.max(14, Math.round(width * 0.02));
  const topY = height - barHeight + Math.round(barHeight * 0.4);
  const botY = height - Math.round(barHeight * 0.22);

  // Top line: VeroDTR Verified Proof + Timestamp
  ctx.fillStyle = "#ffffff";
  ctx.font = `600 ${Math.max(12, Math.round(width * 0.019))}px Inter, system-ui, sans-serif`;
  ctx.fillText(`VeroDTR Proof  •  ${timestamp}`, padX, topY);

  // Bottom line: Student + GPS
  ctx.fillStyle = "#cbd5e1";
  ctx.font = `500 ${Math.max(11, Math.round(width * 0.015))}px Inter, system-ui, sans-serif`;
  ctx.fillText(
    `${studentLabel}${gpsText ? `  •  GPS: ${gpsText}` : ""}`,
    padX,
    botY
  );

  // Right-aligned trust badge (LIVE CAMERA vs UPLOADED FILE)
  const badgeText = captureType === "CAMERA" ? "LIVE CAMERA" : "UPLOADED FILE";
  ctx.font = `700 ${Math.max(10, Math.round(width * 0.014))}px Inter, system-ui, sans-serif`;
  const textW = ctx.measureText(badgeText).width;
  const badgeW = textW + 16;
  const badgeH = 22;
  const badgeX = width - badgeW - padX;
  const badgeY = height - barHeight + Math.round((barHeight - badgeH) / 2);

  ctx.fillStyle = captureType === "CAMERA" ? "#059669" : "#d97706";
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 6);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.fillText(badgeText, badgeX + 8, badgeY + 15);

  return canvas.toDataURL("image/jpeg", 0.84);
}

export function AttendanceEvidenceCapture({
  studentLabel,
  value,
  onChange,
  required = true,
}: AttendanceEvidenceCaptureProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [gpsText, setGpsText] = useState<string | null>(null);

  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsText(
            `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`
          );
        },
        () => {},
        { timeout: 3000 }
      );
    }
    return () => {
      stopCamera();
    };
  }, []);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }

  async function startCamera() {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 40);
    } catch {
      setCameraError("Camera unavailable or permission denied. You can upload a photo instead.");
    }
  }

  function handleSnap() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const dataUrl = burnWatermark(
      video,
      video.videoWidth,
      video.videoHeight,
      studentLabel,
      "CAMERA",
      gpsText
    );
    stopCamera();
    onChange({ dataUrl, type: "CAMERA" });
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const dataUrl = burnWatermark(
          img,
          img.naturalWidth,
          img.naturalHeight,
          studentLabel,
          "UPLOAD",
          gpsText
        );
        onChange({ dataUrl, type: "UPLOAD" });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-neutral-700 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          Attendance Photo Proof
          {required && <span className="text-rose-500">*</span>}{" "}
          <span className="text-neutral-400 font-normal">(auto-watermarked)</span>
        </span>
        {value && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-[11px] font-medium text-neutral-400 hover:text-neutral-800 inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3 h-3" />
            Retake
          </button>
        )}
      </div>

      {cameraError && (
        <div className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
          {cameraError}
        </div>
      )}

      {cameraOpen ? (
        <div className="rounded-xl overflow-hidden border border-neutral-200 bg-neutral-950 relative">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full h-44 object-cover block"
          />
          <div className="p-2.5 bg-neutral-900/90 flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={stopCamera}
              className="h-8 text-xs text-neutral-300 hover:text-white hover:bg-neutral-800"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSnap}
              className="h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
            >
              <Camera className="w-3.5 h-3.5" />
              Snap Verified Photo
            </Button>
          </div>
        </div>
      ) : value ? (
        <div className="rounded-xl overflow-hidden border border-emerald-200 bg-neutral-50">
          <img
            src={value.dataUrl}
            alt="Watermarked attendance proof"
            className="w-full h-40 object-cover block"
          />
          <div className="px-3 py-1.5 bg-white border-t border-neutral-100 flex items-center justify-between text-[11px]">
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                value.type === "CAMERA" ? "text-emerald-700" : "text-amber-700"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  value.type === "CAMERA" ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              {value.type === "CAMERA"
                ? "Live Camera Proof Ready"
                : "Uploaded Photo Watermarked"}
            </span>
            <span className="text-neutral-400">Attaches on next punch</span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={startCamera}
            className="h-10 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 hover:border-neutral-300 text-xs font-medium text-neutral-800 flex items-center justify-center gap-1.5 transition"
          >
            <Camera className="w-3.5 h-3.5 text-emerald-600" />
            Live Camera
          </button>
          <label className="h-10 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 hover:border-neutral-300 text-xs font-medium text-neutral-700 flex items-center justify-center gap-1.5 cursor-pointer transition">
            <Upload className="w-3.5 h-3.5 text-neutral-500" />
            Upload Photo
            <input
              type="file"
              className="hidden"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
            />
          </label>
        </div>
      )}
    </div>
  );
}
