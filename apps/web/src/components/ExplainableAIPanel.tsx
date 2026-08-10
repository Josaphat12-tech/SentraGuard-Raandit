"use client";

import type { Detection } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

interface ExplainableAIPanelProps {
  detection: Detection;
  bodyText?: string;
}

export function ExplainableAIPanel({ detection, bodyText }: ExplainableAIPanelProps) {
  const { explanation, risk_score, risk_level, classification } = detection;
  const highlights = explanation?.highlights || [];
  const pct = Math.round(risk_score * 100);
  const isThreat = risk_level === "high" || risk_level === "critical";

  const highlightText = (text: string) => {
    let result = text;
    for (const h of highlights) {
      if (h.type === "phrase" && result.toLowerCase().includes(h.text.toLowerCase())) {
        const re = new RegExp(`(${h.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
        result = result.replace(re, '<mark class="rounded bg-alert/30 px-1 text-alert-light">$1</mark>');
      }
    }
    return result;
  };

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle>Explainable AI Analysis</CardTitle>
          <p className="mt-2 text-sm leading-relaxed text-text-muted">{explanation?.plain_language}</p>
        </div>
        <Badge variant={isThreat ? "threat" : "safe"} className="shrink-0 text-sm px-3 py-1">
          {classification.toUpperCase()} · {pct}%
        </Badge>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Risk meter */}
        <div>
          <div className="mb-1.5 flex justify-between text-xs text-text-muted">
            <span>Risk score</span>
            <span className="font-mono">{pct}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-base-elevated">
            <div
              className={`h-full rounded-full transition-all ${
                isThreat ? "bg-alert" : risk_level === "medium" ? "bg-brass" : "bg-teal"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {highlights.length > 0 && (
          <div>
            <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-text-muted">
              Detected Indicators
            </h4>
            <div className="space-y-2">
              {highlights.map((h, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-3 rounded-xl bg-base-elevated/50 px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Badge variant="warning">{h.type}</Badge>
                    <span className="truncate font-mono text-sm">{h.text}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-base sm:block">
                      <div className="h-full rounded-full bg-brass" style={{ width: `${h.weight * 100 * 4}%` }} />
                    </div>
                    <span className="font-mono text-xs text-text-muted">{h.weight}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {bodyText && highlights.some((h) => h.type === "phrase") && (
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
              Highlighted Content
            </h4>
            <div
              className="rounded-xl bg-base p-4 text-sm leading-relaxed"
              dangerouslySetInnerHTML={{ __html: highlightText(bodyText) }}
            />
          </div>
        )}

        <div className={`rounded-xl p-4 ${isThreat ? "bg-alert/10" : "bg-teal/10"}`}>
          <p className={`text-sm ${isThreat ? "text-alert-light" : "text-teal-light"}`}>
            {isThreat
              ? "Quarantine sent — you're safe. This email has been isolated from all inboxes."
              : "No immediate action required. This message cleared lightweight risk checks."}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
