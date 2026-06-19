"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader, Loading, EmptyState, ScoreBadge } from "@/components/dashboard/shared";
import { useToast } from "@/components/ui/toast";
import { apiGet, apiSend } from "@/lib/fetcher";
import { copyText } from "@/lib/clipboard";
import { ExternalLink, FileText, Check, X, Copy } from "lucide-react";

interface ManualApp {
  id: string;
  matchScore: number;
  coverLetter: string | null;
  applicationUrl: string | null;
  recommendedCvLabel: string | null;
  status: string;
  job: {
    company: string;
    title: string;
    location: string | null;
    source: string;
    applicationUrl: string | null;
  };
  cv: { label: string } | null;
}

export default function ManualApplicationsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<ManualApp[] | null>(null);
  const [active, setActive] = useState<ManualApp | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    setItems(await apiGet<ManualApp[]>("/api/manual-applications"));
  }

  useEffect(() => {
    load().catch(() => setItems([]));
  }, []);

  async function setStatus(item: ManualApp, status: "COMPLETED" | "DISMISSED") {
    setBusy(item.id);
    try {
      await apiSend(`/api/manual-applications/${item.id}`, "PATCH", { status });
      await load();
    } catch (err) {
      toast({ variant: "error", title: "Update failed", description: String(err) });
    } finally {
      setBusy(null);
    }
  }

  if (!items) return <Loading />;

  const pending = items.filter((i) => i.status === "PENDING");
  const done = items.filter((i) => i.status !== "PENDING");

  return (
    <div>
      <PageHeader
        title="Manual Applications"
        description="High-match internships without a recruiter email. Everything is prepared — just apply via the link."
      />

      {items.length === 0 ? (
        <EmptyState
          title="Nothing to apply manually"
          description="When a strong match has no recruiter email, Candi prepares it here with a cover letter and recommended CV."
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {pending.map((item) => (
              <Card key={item.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base">{item.job.title}</CardTitle>
                    <ScoreBadge score={item.matchScore} />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {item.job.company} · {item.job.location ?? "—"}
                  </p>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-1">
                    <Badge variant="outline">{item.job.source}</Badge>
                    {item.recommendedCvLabel && (
                      <Badge variant="secondary">CV: {item.recommendedCvLabel}</Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(item.applicationUrl || item.job.applicationUrl) && (
                      <a
                        href={item.applicationUrl ?? item.job.applicationUrl ?? "#"}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Button size="sm" className="gap-1">
                          <ExternalLink className="h-4 w-4" /> Apply
                        </Button>
                      </a>
                    )}
                    {item.coverLetter && (
                      <Button size="sm" variant="outline" className="gap-1" onClick={() => setActive(item)}>
                        <FileText className="h-4 w-4" /> Cover letter
                      </Button>
                    )}
                  </div>

                  <div className="flex gap-2 border-t pt-3">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="gap-1 text-emerald-600"
                      disabled={busy === item.id}
                      onClick={() => setStatus(item, "COMPLETED")}
                    >
                      <Check className="h-4 w-4" /> Mark done
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="gap-1 text-muted-foreground"
                      disabled={busy === item.id}
                      onClick={() => setStatus(item, "DISMISSED")}
                    >
                      <X className="h-4 w-4" /> Dismiss
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {done.length > 0 && (
            <div>
              <h2 className="mb-3 text-sm font-medium text-muted-foreground">
                Completed / dismissed ({done.length})
              </h2>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {done.map((item) => (
                  <Card key={item.id} className="opacity-70">
                    <CardContent className="flex items-center justify-between p-4">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{item.job.title}</p>
                        <p className="truncate text-xs text-muted-foreground">{item.job.company}</p>
                      </div>
                      <Badge variant={item.status === "COMPLETED" ? "success" : "secondary"}>
                        {item.status}
                      </Badge>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Cover letter — {active?.job.title} @ {active?.job.company}
            </DialogTitle>
          </DialogHeader>
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">{active?.coverLetter}</p>
          <Button
            variant="outline"
            className="gap-2"
            onClick={async () => {
              if (active?.coverLetter) {
                await copyText(active.coverLetter);
                toast({ variant: "success", title: "Cover letter copied" });
              }
            }}
          >
            <Copy className="h-4 w-4" /> Copy to clipboard
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
