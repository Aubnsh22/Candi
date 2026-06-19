"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, Loading } from "@/components/dashboard/shared";
import { useToast } from "@/components/ui/toast";
import { apiGet, apiSend } from "@/lib/fetcher";
import {
  CITIES,
  COUNTRIES,
  INTERNSHIP_TYPES,
  LANGUAGES,
  MAX_DAILY_APPLICATIONS,
  MIN_MATCH_FLOOR,
} from "@/lib/constants";
import { Loader2, Save } from "lucide-react";

interface Preference {
  cities: string[];
  countries: string[];
  internshipTypes: string[];
  languages: string[];
  minMatchScore: number;
  maxDailyApplications: number;
  autoApply: boolean;
  notificationsEnabled: boolean;
  keywords: string[];
}

export default function SettingsPage() {
  const { toast } = useToast();
  const [pref, setPref] = useState<Preference | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiGet<Preference>("/api/preferences").then(setPref).catch((e) =>
      toast({ variant: "error", title: "Failed to load", description: String(e) }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggle(field: keyof Preference, value: string) {
    setPref((p) => {
      if (!p) return p;
      const arr = p[field] as string[];
      const next = arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value];
      return { ...p, [field]: next };
    });
  }

  async function save() {
    if (!pref) return;
    setSaving(true);
    try {
      await apiSend("/api/preferences", "PUT", {
        ...pref,
        minMatchScore: Math.max(MIN_MATCH_FLOOR, Math.min(100, pref.minMatchScore)),
        maxDailyApplications: Math.max(1, Math.min(MAX_DAILY_APPLICATIONS, pref.maxDailyApplications)),
      });
      toast({ variant: "success", title: "Preferences saved" });
    } catch (err) {
      toast({ variant: "error", title: "Save failed", description: String(err) });
    } finally {
      setSaving(false);
    }
  }

  if (!pref) return <Loading />;

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Settings"
        description="Tune where and how Candi searches and applies on your behalf."
        action={
          <Button onClick={save} disabled={saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save changes
          </Button>
        }
      />

      <div className="space-y-6">
        <CheckGroup
          title="Cities"
          description="Where you want to do your internship."
          options={CITIES as readonly string[]}
          selected={pref.cities}
          onToggle={(v) => toggle("cities", v)}
        />
        <CheckGroup
          title="Countries"
          options={COUNTRIES as readonly string[]}
          selected={pref.countries}
          onToggle={(v) => toggle("countries", v)}
        />
        <CheckGroup
          title="Internship types"
          options={INTERNSHIP_TYPES as readonly string[]}
          selected={pref.internshipTypes}
          onToggle={(v) => toggle("internshipTypes", v)}
        />
        <CheckGroup
          title="Languages"
          options={LANGUAGES as readonly string[]}
          selected={pref.languages}
          onToggle={(v) => toggle("languages", v)}
        />

        <Card>
          <CardHeader>
            <CardTitle>Matching & limits</CardTitle>
            <CardDescription>
              Quality over quantity — {MAX_DAILY_APPLICATIONS} applies/day is a hard maximum, not a target.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="minScore">
                Minimum match score ({pref.minMatchScore}%) — floor {MIN_MATCH_FLOOR}%
              </Label>
              <Input
                id="minScore"
                type="number"
                min={MIN_MATCH_FLOOR}
                max={100}
                value={pref.minMatchScore}
                onChange={(e) => setPref({ ...pref, minMatchScore: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="maxDaily">
                Max daily applications (≤ {MAX_DAILY_APPLICATIONS})
              </Label>
              <Input
                id="maxDaily"
                type="number"
                min={1}
                max={MAX_DAILY_APPLICATIONS}
                value={pref.maxDailyApplications}
                onChange={(e) => setPref({ ...pref, maxDailyApplications: Number(e.target.value) })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Keywords</CardTitle>
            <CardDescription>Comma-separated focus areas, e.g. AI, Machine Learning, Python.</CardDescription>
          </CardHeader>
          <CardContent>
            <Input
              value={pref.keywords.join(", ")}
              onChange={(e) =>
                setPref({
                  ...pref,
                  keywords: e.target.value
                    .split(",")
                    .map((k) => k.trim())
                    .filter(Boolean),
                })
              }
              placeholder="AI, Machine Learning, Data Science, Python"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Automation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ToggleRow
              label="Auto-apply by email"
              description="Send applications automatically when a recruiter email is available."
              checked={pref.autoApply}
              onChange={(v) => setPref({ ...pref, autoApply: v })}
            />
            <ToggleRow
              label="Daily summary emails"
              description="Receive a summary email after each daily run."
              checked={pref.notificationsEnabled}
              onChange={(v) => setPref({ ...pref, notificationsEnabled: v })}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function CheckGroup({
  title,
  description,
  options,
  selected,
  onToggle,
}: {
  title: string;
  description?: string;
  options: readonly string[];
  selected: string[];
  onToggle: (v: string) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-wrap gap-3">
        {options.map((o) => (
          <label
            key={o}
            className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5"
          >
            <Checkbox checked={selected.includes(o)} onCheckedChange={() => onToggle(o)} />
            {o}
          </label>
        ))}
      </CardContent>
    </Card>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
