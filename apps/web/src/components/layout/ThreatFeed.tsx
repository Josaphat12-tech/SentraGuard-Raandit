"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Shield } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { getWsUrl } from "@/lib/brand";

interface ThreatAlert {
  id: string;
  subject: string;
  risk_level: string;
  message: string;
}

export function ThreatFeed() {
  const [alerts, setAlerts] = useState<ThreatAlert[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let timer: ReturnType<typeof setInterval>;

    const connect = () => {
      try {
        ws = new WebSocket(`${getWsUrl()}/ws/alerts`);
        ws.onopen = () => setConnected(true);
        ws.onclose = () => setConnected(false);
        ws.onmessage = (e) => {
          try {
            const data = JSON.parse(e.data);
            if (data.type === "threat_alert") {
              setAlerts((prev) => [
                {
                  id: data.email_id,
                  subject: data.subject,
                  risk_level: data.risk_level,
                  message: data.message,
                },
                ...prev.slice(0, 4),
              ]);
            }
          } catch {
            /* ignore */
          }
        };
        timer = setInterval(() => ws?.readyState === WebSocket.OPEN && ws.send("ping"), 30000);
      } catch {
        setConnected(false);
      }
    };

    connect();
    return () => {
      clearInterval(timer);
      ws?.close();
    };
  }, []);

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-sm">
      <Badge variant={connected ? "live" : "neutral"} className="shrink-0">
        {connected ? "Live" : "Offline"}
      </Badge>
      {alerts.length > 0 ? (
        <div className="flex min-w-0 animate-marquee items-center gap-2">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-alert" />
          <p className="truncate text-text-muted">
            <span className="font-medium text-alert">{alerts[0].risk_level.toUpperCase()}</span>
            {" — "}
            {alerts[0].subject}
          </p>
        </div>
      ) : (
        <p className="flex items-center gap-1.5 truncate text-text-muted">
          <Shield className="h-3.5 w-3.5 shrink-0 text-teal" />
          All branches protected
        </p>
      )}
    </div>
  );
}
