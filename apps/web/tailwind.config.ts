import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        base: {
          DEFAULT: "#12172B",
          surface: "#1B2140",
          elevated: "#242B52",
        },
        brass: {
          DEFAULT: "#C9A227",
          light: "#E0BC4A",
          dark: "#A6851F",
        },
        teal: {
          DEFAULT: "#3FA796",
          light: "#5BC4B2",
          dark: "#2D8578",
        },
        alert: {
          DEFAULT: "#E15554",
          light: "#F0706F",
          dark: "#C43E3D",
        },
        text: {
          primary: "#EDEFF7",
          muted: "#8B93B0",
          inverse: "#12172B",
        },
      },
      fontFamily: {
        display: ["var(--font-fraunces)", "Georgia", "serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-ibm-plex-mono)", "monospace"],
      },
      animation: {
        "lantern-pulse": "lantern-pulse 3s ease-in-out infinite",
        "fade-up": "fade-up 0.6s ease-out forwards",
        "slide-in-left": "slide-in-left 0.25s ease-out",
        "slide-in-right": "slide-in-right 0.25s ease-out",
        "slide-in-up": "slide-in-up 0.3s ease-out",
        marquee: "marquee 20s linear infinite",
      },
      keyframes: {
        "lantern-pulse": {
          "0%, 100%": { opacity: "0.7", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.05)" },
        },
        "fade-up": {
          from: { opacity: "0", transform: "translateY(20px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "slide-in-left": {
          from: { transform: "translateX(-100%)" },
          to: { transform: "translateX(0)" },
        },
        "slide-in-right": {
          from: { transform: "translateX(100%)" },
          to: { transform: "translateX(0)" },
        },
        "slide-in-up": {
          from: { transform: "translateY(100%)" },
          to: { transform: "translateY(0)" },
        },
        marquee: {
          "0%, 100%": { transform: "translateX(0)" },
          "50%": { transform: "translateX(-4px)" },
        },
      },
      boxShadow: {
        lantern: "0 0 40px rgba(201, 162, 39, 0.15)",
        card: "0 4px 24px rgba(0, 0, 0, 0.25)",
        glow: "0 0 60px rgba(201, 162, 39, 0.08)",
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "mesh": "radial-gradient(at 40% 20%, rgba(201,162,39,0.08) 0px, transparent 50%), radial-gradient(at 80% 0%, rgba(63,167,150,0.06) 0px, transparent 50%)",
      },
    },
  },
  plugins: [],
};

export default config;
