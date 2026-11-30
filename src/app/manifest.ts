import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "VeroDTR",
    short_name: "VeroDTR",
    description:
      "Verified On-the-Job Training monitoring with live watermarked attendance, CSC Form 48 PDF/Excel exports, and multi-file narrative reports.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone"],
    orientation: "portrait-primary",
    background_color: "#ffffff",
    theme_color: "#2563EB",
    categories: ["education", "productivity"],
    icons: [
      {
        src: "/brand/icon-192.png?v=3",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/icon-512.png?v=3",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/maskable-512.png?v=3",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Attendance & DTR",
        short_name: "Attendance",
        url: "/student/attendance",
        icons: [{ src: "/brand/icon-192.png?v=3", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Narrative Reports",
        short_name: "Reports",
        url: "/student/reports",
        icons: [{ src: "/brand/icon-192.png?v=3", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
