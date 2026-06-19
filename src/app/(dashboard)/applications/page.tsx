"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Loading, EmptyState, ScoreBadge } from "@/components/dashboard/shared";
import { apiGet } from "@/lib/fetcher";
import { formatDateTime } from "@/lib/utils";
import { FileText } from "lucide-react";

interface Application {
  id: string;
  mode: string;
  status: string;
  matchScore: number;
  recruiterEmail: string | null;
  coverLetter: string | null;
  emailSubject: string | null;
  sentAt: string | null;
  createdAt: string;
  job: { company: string; title: string; location: string | null; source: string };
  cv: { label: string } | null;
}

const STATUS_VARIANT: Record<string, "default" | "secondary" | "success" | "warning" | "destructive"> = {
  SENT: "success",
  PENDING: "warning",
  FAILED: "destructive",
  RESPONDED: "default",
  REJECTED: "secondary",
};

export default function ApplicationsPage() {
  const [apps, setApps] = useState<Application[] | null>(null);
  const [active, setActive] = useState<Application | null>(null);

  useEffect(() => {
    apiGet<Application[]>("/api/applications").then(setApps).catch(() => setApps([]));
  }, []);

  if (!apps) return <Loading />;

  return (
    <div>
      <PageHeader title="Applications" description="Internships Candi applied to automatically by email." />

      {apps.length === 0 ? (
        <EmptyState
          title="No automatic applications yet"
          description="When a job has a recruiter email and matches ≥ your threshold, Candi applies and it appears here."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Position</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Match</TableHead>
                  <TableHead>CV</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Sent</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {apps.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.job.title}</TableCell>
                    <TableCell>{a.job.company}</TableCell>
                    <TableCell>
                      <ScoreBadge score={a.matchScore} />
                    </TableCell>
                    <TableCell>{a.cv?.label ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[a.status] ?? "secondary"}>{a.status}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {a.sentAt ? formatDateTime(a.sentAt) : "—"}
                    </TableCell>
                    <TableCell>
                      {a.coverLetter && (
                        <Button size="sm" variant="ghost" className="gap-1" onClick={() => setActive(a)}>
                          <FileText className="h-4 w-4" /> Letter
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{active?.emailSubject ?? "Cover letter"}</DialogTitle>
          </DialogHeader>
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">{active?.coverLetter}</p>
        </DialogContent>
      </Dialog>
    </div>
  );
}
