"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PageHeader, Loading, EmptyState } from "@/components/dashboard/shared";
import { useToast } from "@/components/ui/toast";
import { apiGet, apiUpload, apiSend } from "@/lib/fetcher";
import { formatDate } from "@/lib/utils";
import {
  Upload,
  FileText,
  Trash2,
  RefreshCw,
  CheckCircle2,
  Loader2,
  ExternalLink,
} from "lucide-react";

interface Cv {
  id: string;
  label: string;
  fileName: string;
  fileType: string;
  status: string;
  isValidated: boolean;
  createdAt: string;
  profile?: { id: string; title: string; focusAreas: string[] } | null;
}

const STATUS_VARIANT: Record<string, "default" | "secondary" | "success" | "warning" | "destructive"> = {
  UPLOADED: "secondary",
  PROCESSING: "warning",
  ANALYZED: "default",
  VALIDATED: "success",
  FAILED: "destructive",
};

export default function CvsPage() {
  const { toast } = useToast();
  const [cvs, setCvs] = useState<Cv[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function load() {
    try {
      setCvs(await apiGet<Cv[]>("/api/cvs"));
    } catch (e) {
      toast({ variant: "error", title: "Failed to load CVs", description: String(e) });
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    if (!(fd.get("file") instanceof File) || (fd.get("file") as File).size === 0) {
      toast({ variant: "error", title: "Please choose a PDF or DOCX file" });
      return;
    }
    setUploading(true);
    try {
      await apiUpload<Cv>("/api/cvs", fd);
      toast({ variant: "success", title: "CV uploaded & analyzed" });
      setOpen(false);
      form.reset();
      await load();
    } catch (err) {
      toast({ variant: "error", title: "Upload failed", description: String(err) });
    } finally {
      setUploading(false);
    }
  }

  async function toggleValidate(cv: Cv) {
    setBusy(cv.id);
    try {
      await apiSend(`/api/cvs/${cv.id}`, "PATCH", { isValidated: !cv.isValidated });
      await load();
    } catch (err) {
      toast({ variant: "error", title: "Update failed", description: String(err) });
    } finally {
      setBusy(null);
    }
  }

  async function reanalyze(cv: Cv) {
    setBusy(cv.id);
    try {
      await apiSend(`/api/cvs/${cv.id}/reanalyze`, "POST");
      toast({ variant: "success", title: "Re-analyzed" });
      await load();
    } catch (err) {
      toast({ variant: "error", title: "Re-analyze failed", description: String(err) });
    } finally {
      setBusy(null);
    }
  }

  async function remove(cv: Cv) {
    if (!confirm(`Delete "${cv.label}"?`)) return;
    setBusy(cv.id);
    try {
      await apiSend(`/api/cvs/${cv.id}`, "DELETE");
      await load();
    } catch (err) {
      toast({ variant: "error", title: "Delete failed", description: String(err) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="My CVs"
        description="Upload AI, Data, Software or Full-Stack CVs. Each is analyzed into a profile."
        action={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Upload className="h-4 w-4" /> Upload CV
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Upload a CV</DialogTitle>
                <DialogDescription>PDF or DOCX, up to 10MB. We&apos;ll analyze it instantly.</DialogDescription>
              </DialogHeader>
              <form onSubmit={onUpload} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="label">Label</Label>
                  <Input id="label" name="label" placeholder="e.g. AI / Machine Learning CV" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="file">File</Label>
                  <Input id="file" name="file" type="file" accept=".pdf,.docx" ref={fileRef} required />
                </div>
                <Button type="submit" className="w-full" disabled={uploading}>
                  {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {uploading ? "Analyzing…" : "Upload & analyze"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      {!cvs ? (
        <Loading />
      ) : cvs.length === 0 ? (
        <EmptyState
          title="No CVs yet"
          description="Upload your first CV to let Candi build your profile and start matching internships."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {cvs.map((cv) => (
            <Card key={cv.id}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-semibold">{cv.label}</p>
                      <p className="text-xs text-muted-foreground">{cv.fileName}</p>
                    </div>
                  </div>
                  <Badge variant={STATUS_VARIANT[cv.status] ?? "secondary"}>{cv.status}</Badge>
                </div>

                {cv.profile && (
                  <div className="mt-4">
                    <p className="text-sm font-medium">{cv.profile.title}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {cv.profile.focusAreas.slice(0, 4).map((f) => (
                        <Badge key={f} variant="outline" className="text-xs">
                          {f}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <p className="mt-3 text-xs text-muted-foreground">Uploaded {formatDate(cv.createdAt)}</p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant={cv.isValidated ? "secondary" : "default"}
                    onClick={() => toggleValidate(cv)}
                    disabled={busy === cv.id || cv.status === "FAILED"}
                    className="gap-1"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {cv.isValidated ? "Validated" : "Validate"}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => reanalyze(cv)} disabled={busy === cv.id} className="gap-1">
                    <RefreshCw className="h-4 w-4" /> Re-analyze
                  </Button>
                  <a href={`/api/cvs/${cv.id}/file`} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="ghost" className="gap-1">
                      <ExternalLink className="h-4 w-4" /> View
                    </Button>
                  </a>
                  <Button size="sm" variant="ghost" onClick={() => remove(cv)} disabled={busy === cv.id} className="gap-1 text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
