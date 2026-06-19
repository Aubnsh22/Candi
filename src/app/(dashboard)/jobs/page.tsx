"use client";

import { useEffect, useState, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Loading, EmptyState } from "@/components/dashboard/shared";
import { JOB_SOURCES } from "@/lib/constants";
import { apiGet } from "@/lib/fetcher";
import { formatDate, truncate } from "@/lib/utils";
import { ExternalLink, Search, Mail } from "lucide-react";

interface Job {
  id: string;
  source: string;
  company: string;
  title: string;
  description: string;
  location: string | null;
  recruiterEmail: string | null;
  applicationUrl: string | null;
  internshipType: string | null;
  status: string;
  publishedAt: string | null;
}

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [q, setQ] = useState("");
  const [source, setSource] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (source) params.set("source", source);
    setJobs(await apiGet<Job[]>(`/api/jobs?${params.toString()}`));
  }, [q, source]);

  useEffect(() => {
    const t = setTimeout(() => {
      load().catch(() => setJobs([]));
    }, 250);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div>
      <PageHeader title="Jobs" description="All collected internships from every source." />

      <Card className="mb-4">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by title or company…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
          >
            <option value="">All sources</option>
            {JOB_SOURCES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {!jobs ? (
        <Loading />
      ) : jobs.length === 0 ? (
        <EmptyState
          title="No jobs found"
          description="Run the daily pipeline (top-right “Run now”) to collect internships."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Position</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Published</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.map((j) => (
                  <TableRow key={j.id}>
                    <TableCell>
                      <p className="font-medium">{truncate(j.title, 50)}</p>
                      <p className="text-xs text-muted-foreground">{truncate(j.description, 60)}</p>
                    </TableCell>
                    <TableCell>{j.company}</TableCell>
                    <TableCell>{j.location ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{j.source}</Badge>
                    </TableCell>
                    <TableCell>{j.internshipType ?? "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{formatDate(j.publishedAt)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        {j.recruiterEmail && (
                          <span title={j.recruiterEmail}>
                            <Mail className="h-4 w-4 text-emerald-600" />
                          </span>
                        )}
                        {j.applicationUrl && (
                          <a href={j.applicationUrl} target="_blank" rel="noreferrer">
                            <Button size="icon" variant="ghost">
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          </a>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
