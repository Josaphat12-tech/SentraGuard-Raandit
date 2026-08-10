"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Mail, Search, Upload } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/layout/EmptyState";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { StatusBadge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { formatRelativeTime } from "@/lib/utils";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "quarantined", label: "Quarantined" },
  { value: "processed", label: "Processed" },
  { value: "ingested", label: "Pending" },
] as const;

export default function EmailsPage() {
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const { toast } = useToast();
  const router = useRouter();

  const { data: emails, isLoading, isError, refetch } = useQuery({
    queryKey: ["emails", filter === "all" ? undefined : filter],
    queryFn: () => api.getEmails(filter === "all" ? undefined : filter),
  });

  const filtered = useMemo(() => {
    if (!emails) return [];
    if (!search.trim()) return emails;
    const q = search.toLowerCase();
    return emails.filter(
      (e) => e.subject?.toLowerCase().includes(q) || e.sender?.toLowerCase().includes(q)
    );
  }, [emails, search]);

  const handleUpload = async (file: File) => {
    try {
      await api.uploadEmail(file);
      toast("Email uploaded and queued for analysis", "success");
      refetch();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Upload failed", "error");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Email Inbox"
        description="Inspect flagged, quarantined, and analyzed messages"
        action={
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-base-elevated bg-base-surface px-3 h-9 text-xs font-semibold hover:bg-base-elevated">
            <input
              type="file"
              accept=".eml,.mbox"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
            />
            <Upload className="h-4 w-4" /> Upload .eml
          </label>
        }
      />

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <Input
            placeholder="Search subject or sender..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ps-10"
          />
        </div>
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-base-surface p-1">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === f.value ? "bg-brass/15 text-brass" : "text-text-muted hover:text-text-primary"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
        </div>
      ) : isError ? (
        <EmptyState
          icon={Mail}
          title="Could not load emails"
          description="Check your connection and try again. If you just signed in, refresh the page."
          action={{ label: "Retry", onClick: () => refetch() }}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Mail}
          title="No emails found"
          description="Upload a sample .eml file or connect Outlook under Integrations to start ingesting."
          action={{
            label: "Go to Integrations",
            onClick: () => router.push("/dashboard/integrations"),
          }}
        />
      ) : (
        <div className="space-y-2">
          {filtered.map((email, i) => (
            <motion.div
              key={email.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.015, 0.12), duration: 0.15 }}
            >
              <Link href={`/dashboard/emails/${email.id}`}>
                <Card className="transition-all hover:border-brass/30 hover:shadow-lantern">
                  <CardContent className="flex items-center gap-4 !py-4">
                    <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                      email.status === "quarantined" ? "bg-alert/10" : "bg-base-elevated"
                    }`}>
                      <Mail className={`h-5 w-5 ${email.status === "quarantined" ? "text-alert" : "text-text-muted"}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{email.subject || "(no subject)"}</p>
                      <p className="truncate text-sm text-text-muted">{email.sender}</p>
                    </div>
                    <div className="shrink-0 text-end">
                      <StatusBadge status={email.status} />
                      {email.received_at && (
                        <p className="mt-1 hidden text-[10px] text-text-muted sm:block">
                          {formatRelativeTime(email.received_at)}
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
