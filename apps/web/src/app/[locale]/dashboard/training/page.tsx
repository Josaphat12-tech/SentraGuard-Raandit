"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, CheckCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/layout/EmptyState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/store";

export default function TrainingPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fetchUser = useAuthStore((s) => s.fetchUser);
  const [activeModule, setActiveModule] = useState<string | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);

  const { data: modules, isLoading } = useQuery({
    queryKey: ["training-modules"],
    queryFn: () => api.getTrainingModules(),
  });

  const completeMutation = useMutation({
    mutationFn: (id: string) => api.completeTrainingModule(id),
    onSuccess: async (res) => {
      toast(res.message, "success");
      await fetchUser();
      queryClient.invalidateQueries({ queryKey: ["impact"] });
      queryClient.invalidateQueries({ queryKey: ["training-modules"] });
      setActiveModule(null);
      setSlideIdx(0);
    },
    onError: (err: Error) => toast(err.message, "error"),
  });

  const current = modules?.find((m) => m.id === activeModule);
  const slides = current?.content?.slides ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Training & Awareness"
        description="Bite-sized lessons that build real-world phishing defense skills"
      />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2].map((i) => <Skeleton key={i} className="h-40" />)}
        </div>
      ) : !modules?.length ? (
        <EmptyState
          icon={BookOpen}
          title="No modules published"
          description="Training content will appear here once your CSO publishes lessons."
        />
      ) : !activeModule ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {modules.map((m) => (
            <Card
              key={m.id}
              className="cursor-pointer transition-all hover:border-brass/30 hover:shadow-lantern"
              onClick={() => { setActiveModule(m.id); setSlideIdx(0); }}
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{m.title}</CardTitle>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge variant="warning">{m.difficulty}</Badge>
                    {m.completed && <Badge variant="safe">Completed</Badge>}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-text-muted">
                  {m.duration_minutes} min · {(m.content?.slides ?? []).length} slides
                </p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {m.tags?.map((tag) => (
                    <Badge key={tag} variant="neutral">{tag}</Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>{current?.title}</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setActiveModule(null)}>Exit</Button>
          </CardHeader>
          <CardContent>
            {/* Progress */}
            <div className="mb-6 flex gap-1">
              {slides.map((_, i) => (
                <div
                  key={i}
                  className={`h-1 flex-1 rounded-full ${i <= slideIdx ? "bg-brass" : "bg-base-elevated"}`}
                />
              ))}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={slideIdx}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="min-h-[160px] rounded-xl bg-base-elevated/40 p-6"
              >
                <h3 className="font-display text-xl font-semibold text-brass">
                  {slides[slideIdx]?.title}
                </h3>
                <p className="mt-3 text-text-muted leading-relaxed">{slides[slideIdx]?.body}</p>
              </motion.div>
            </AnimatePresence>

            <div className="mt-6 flex items-center justify-between">
              <Button
                variant="secondary"
                size="sm"
                disabled={slideIdx === 0}
                onClick={() => setSlideIdx((s) => s - 1)}
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </Button>
              <span className="font-mono text-xs text-text-muted">
                {slideIdx + 1} / {slides.length}
              </span>
              {slideIdx < slides.length - 1 ? (
                <Button size="sm" onClick={() => setSlideIdx((s) => s + 1)}>
                  Next <ChevronRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  size="sm"
                  disabled={completeMutation.isPending || !!current?.completed}
                  onClick={() => activeModule && completeMutation.mutate(activeModule)}
                >
                  <CheckCircle className="h-4 w-4" />
                  {current?.completed ? "Already completed" : "Mark complete"}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
