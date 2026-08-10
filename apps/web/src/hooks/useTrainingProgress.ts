"use client";

import { useEffect, useRef, useState } from "react";
import { getWsUrl } from "@/lib/brand";
import type { TrainingProgressEvent } from "@/types/mlops";

export function useTrainingProgress(runId: string | null, enabled: boolean) {
  const [progress, setProgress] = useState({ pct: 0, stage: "", message: "" });
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!enabled || !runId) return;

    const ws = new WebSocket(`${getWsUrl()}/ws/alerts`);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as TrainingProgressEvent;
        if (data.type === "training_progress" && data.training_run_id === runId) {
          setProgress({
            pct: Math.round(data.progress * 100),
            stage: data.stage,
            message: data.message,
          });
        }
      } catch {
        /* ignore non-json */
      }
    };

    ws.onopen = () => ws.send("ping");

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [runId, enabled]);

  return progress;
}
