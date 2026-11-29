import React from "react";

interface BrandLogoProps {
  size?: number;
  variant?: "tile" | "mark" | "mono-white";
  className?: string;
}

export function BrandLogo({
  size = 32,
  variant = "tile",
  className = "",
}: BrandLogoProps) {
  if (variant === "tile") {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 256 256"
        width={size}
        height={size}
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
        <rect width="256" height="256" rx="58" fill="#2563EB" />
        <g transform="translate(128 128) scale(0.76) translate(-128 -128)">
          <path
            d="M 37 78 L 81 78 L 115 146 L 93 190 Z"
            fill="#93C5FD"
          />
          <path
            d="M 105 198 L 149 198 L 219 58 L 175 58 Z"
            fill="#FFFFFF"
          />
        </g>
      </svg>
    );
  }

  const leftFill = variant === "mono-white" ? "#FFFFFF" : "#0B1221";
  const rightFill = variant === "mono-white" ? "#FFFFFF" : "#2563EB";

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M 37 78 L 81 78 L 115 146 L 93 190 Z"
        fill={leftFill}
      />
      <path
        d="M 105 198 L 149 198 L 219 58 L 175 58 Z"
        fill={rightFill}
      />
    </svg>
  );
}
