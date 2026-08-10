"use client";

interface LanternRingProps {
  riskLevel?: "low" | "medium" | "high" | "critical" | "normal";
  size?: number;
  className?: string;
}

/** Lightweight CSS lantern mark — no Framer Motion (keeps nav shell snappy). */
export function LanternRing({ riskLevel = "normal", size = 200, className = "" }: LanternRingProps) {
  const color =
    riskLevel === "critical" || riskLevel === "high"
      ? "#E15554"
      : riskLevel === "medium"
        ? "#C9A227"
        : "#C9A227";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      className={className}
      aria-hidden
    >
      <defs>
        <radialGradient id={`lanternGlow-${size}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={color} stopOpacity="0.4" />
          <stop offset="70%" stopColor={color} stopOpacity="0.1" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="90" fill={`url(#lanternGlow-${size})`} className="animate-lantern-pulse" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
        <line
          key={angle}
          x1="100"
          y1="100"
          x2={100 + 70 * Math.cos((angle * Math.PI) / 180)}
          y2={100 + 70 * Math.sin((angle * Math.PI) / 180)}
          stroke={color}
          strokeWidth="1.5"
          strokeOpacity="0.35"
        />
      ))}
      <circle cx="100" cy="100" r="18" fill={color} fillOpacity="0.85" />
      <circle cx="100" cy="100" r="8" fill="#EDEFF7" fillOpacity="0.9" />
    </svg>
  );
}
