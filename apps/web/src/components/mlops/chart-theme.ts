export const CHART_COLORS = {
  brass: "#C9A227",
  teal: "#3FA796",
  alert: "#E15554",
  muted: "#6B7280",
  surface: "#1A2038",
  grid: "rgba(201, 162, 39, 0.12)",
} as const;

export const CHART_THEME = {
  axis: { stroke: CHART_COLORS.muted, fontSize: 11, fontFamily: "var(--font-ibm-plex-mono)" },
  grid: { stroke: CHART_COLORS.grid, strokeDasharray: "3 3" },
  tooltip: {
    contentStyle: {
      background: CHART_COLORS.surface,
      border: "1px solid rgba(201, 162, 39, 0.3)",
      borderRadius: "8px",
      fontSize: "12px",
    },
  },
};

export const CLASS_COLORS = ["#3FA796", "#C9A227", "#E15554", "#8B7EC8", "#4A90A4"];
