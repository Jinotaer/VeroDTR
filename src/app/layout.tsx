import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
import { PwaRegistrar } from "@/components/PwaRegistrar";

export const viewport: Viewport = {
  themeColor: "#2563EB",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "VeroDTR — OJT Attendance, DTR & Narrative Report System",
  description:
    "Verified On-the-Job Training monitoring system with live watermarked attendance, CSC Form 48 PDF/Excel exports, tamper-evident QR verification, and multi-file narrative reports.",
  applicationName: "VeroDTR",
  appleWebApp: {
    capable: true,
    title: "VeroDTR",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/brand/verodtr-app-icon.svg?v=2", type: "image/svg+xml" },
      { url: "/favicon.ico?v=2", sizes: "any" },
    ],
    shortcut: "/brand/verodtr-app-icon.svg?v=2",
    apple: [{ url: "/brand/apple-touch-icon.png?v=2", sizes: "180x180" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="font-sans">
      <body className="min-h-screen bg-background text-foreground">
        <ToastProvider>
          {children}
          <PwaRegistrar />
        </ToastProvider>
      </body>
    </html>
  );
}
