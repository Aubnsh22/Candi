"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, Loading, EmptyState, ScoreBadge } from "@/components/dashboard/shared";
import { apiGet } from "@/lib/fetcher";
import { formatDate } from "@/lib/utils";
import { Briefcase, Send, ClipboardList } from "lucide-react";

interface ReportDetail {
  company: string;
  title: string;
  score: number;
  mode: string;
  url: string | null;
}

interface Report {
  id: string;
  date: string;
  jobsFound: number;
  applicationsSent: number;
  manualApplications: number;
  averageMatchScore: number;
  summary: string | null;
  details: ReportDetail[] | null;
}

export default function ReportsPage() {
  const [reports, setReports] = useState<Report[] | null>(null);

  useEffect(() => {
    apiGet<Report[]>("/api/reports").then(setReports).catch(() => setReports([]));
  }, []);

  if (!reports) return <Loading />;

  return (
    <div>
      <PageHeader title="Daily Reports" description="Your day-by-day internship automation history." />

      {reports.length === 0 ? (
        <EmptyState
          title="No reports yet"
          description="A report is generated each day the pipeline runs. Click “Run now” to create your first."
        />
      ) : (
        <div className="space-y-5">
          {reports.map((r) => (
            <Card key={r.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <CardTitle>Report · {formatDate(r.date)}</CardTitle>
                  <div className="flex flex-wrap gap-4 text-sm">
                    <span className="flex items-center gap-1.5">
                      <Briefcase className="h-4 w-4 text-muted-foreground" /> {r.jobsFound} found
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Send className="h-4 w-4 text-primary" /> {r.applicationsSent} sent
                    </span>
                    <span className="flex items-center gap-1.5">
                      <ClipboardList className="h-4 w-4 text-amber-600" /> {r.manualApplications} manual
                    </span>
                    <span className="flex items-center gap-1.5">
                      Avg <ScoreBadge score={r.averageMatchScore} />
                    </span>
                  </div>
                </div>
              </CardHeader>
              {r.details && r.details.length > 0 && (
                <CardContent>
                  <div className="space-y-2">
                    {r.details.map((d, i) => (
                      <div
                        key={i}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{d.title}</p>
                          <p className="truncate text-xs text-muted-foreground">{d.company}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={d.mode === "AUTOMATIC" ? "success" : "warning"}>
                            {d.mode === "AUTOMATIC" ? "Auto-applied" : "Manual"}
                          </Badge>
                          <ScoreBadge score={d.score} />
                          {d.url && (
                            <a
                              href={d.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs text-primary hover:underline"
                            >
                              Open
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
