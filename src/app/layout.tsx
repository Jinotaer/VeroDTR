import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: "VeroDTR — OJT Attendance, DTR & Narrative Report System",
  description:
    "Multi-role On-the-Job Training monitoring system with CSC Form 48 PDF/Excel exports, tamper-evident QR verification, and narrative report review.",
  icons: {
    icon: [
      { url: "/brand/verodtr-app-icon.svg?v=2", type: "image/svg+xml" },
      { url: "/favicon.ico?v=2", sizes: "any" },
    ],
    shortcut: "/brand/verodtr-app-icon.svg?v=2",
    apple: [{ url: "/apple-touch-icon.png?v=2", sizes: "180x180" }],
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
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
