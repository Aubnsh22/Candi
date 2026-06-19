"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, Loading, EmptyState } from "@/components/dashboard/shared";
import { useToast } from "@/components/ui/toast";
import { apiGet, apiSend } from "@/lib/fetcher";
import { CheckCircle2, Code2, GraduationCap, Languages } from "lucide-react";

interface Profile {
  id: string;
  title: string;
  summary: string;
  skills: string[];
  technologies: string[];
  programmingLanguages: string[];
  frameworks: string[];
  languages: string[];
  focusAreas: string[];
  certifications: string[];
  isValidated: boolean;
  cv: { id: string; label: string };
}

export default function ProfilesPage() {
  const { toast } = useToast();
  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    setProfiles(await apiGet<Profile[]>("/api/profiles"));
  }

  useEffect(() => {
    load().catch((e) => toast({ variant: "error", title: "Failed to load", description: String(e) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function toggle(p: Profile) {
    setBusy(p.id);
    try {
      await apiSend(`/api/profiles/${p.id}`, "PATCH", { isValidated: !p.isValidated });
      await load();
    } catch (err) {
      toast({ variant: "error", title: "Update failed", description: String(err) });
    } finally {
      setBusy(null);
    }
  }

  if (!profiles) return <Loading />;

  return (
    <div>
      <PageHeader
        title="Profiles"
        description="AI-generated professional profiles from your CVs. Validate them to use in matching."
      />
      {profiles.length === 0 ? (
        <EmptyState
          title="No profiles yet"
          description="Upload a CV first — Candi will analyze it and create a profile here."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {profiles.map((p) => (
            <Card key={p.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle>{p.title}</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">from {p.cv.label}</p>
                  </div>
                  <Badge variant={p.isValidated ? "success" : "secondary"}>
                    {p.isValidated ? "Validated" : "Pending"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">{p.summary}</p>

                {p.focusAreas.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {p.focusAreas.map((f) => (
                      <Badge key={f}>{f}</Badge>
                    ))}
                  </div>
                )}

                <Section icon={Code2} title="Programming & Frameworks" items={[...p.programmingLanguages, ...p.frameworks]} />
                <Section icon={Code2} title="Technologies" items={p.technologies} />
                <Section icon={Languages} title="Languages" items={p.languages} />
                <Section icon={GraduationCap} title="Certifications" items={p.certifications} />

                <Button
                  size="sm"
                  variant={p.isValidated ? "secondary" : "default"}
                  onClick={() => toggle(p)}
                  disabled={busy === p.id}
                  className="gap-1"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {p.isValidated ? "Validated" : "Validate profile"}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  items,
}: {
  icon: typeof Code2;
  title: string;
  items: string[];
}) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="h-3.5 w-3.5" /> {title}
      </p>
      <div className="flex flex-wrap gap-1">
        {items.slice(0, 18).map((i) => (
          <Badge key={i} variant="outline" className="text-xs font-normal">
            {i}
          </Badge>
        ))}
      </div>
    </div>
  );
}
