"use client";

import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Briefcase, Send, ClipboardList, Target, TrendingUp, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, StatCard, Loading, ScoreBadge } from "@/components/dashboard/shared";
import { apiGet } from "@/lib/fetcher";
import { formatDate } from "@/lib/utils";

interface DashboardData {
  metrics: {
    jobsFound: number;
    applicationsSent: number;
    manualApplications: number;
    successRate: number;
    averageMatchScore: number;
    cvCount: number;
  };
  recentApplications: {
    id: string;
    matchScore: number;
    status: string;
    createdAt: string;
    job: { company: string; title: string };
  }[];
  daily: {
    date: string;
    jobsFound: number;
    applicationsSent: number;
    manualApplications: number;
    averageMatchScore: number;
  }[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<DashboardData>("/api/dashboard").then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="text-destructive">{error}</p>;
  if (!data) return <Loading />;

  const { metrics } = data;
  const chartData = data.daily.map((d) => ({
    date: formatDate(d.date),
    Sent: d.applicationsSent,
    Manual: d.manualApplications,
    Found: d.jobsFound,
  }));

  return (
    <div>
      <PageHeader title="Dashboard" description="Your internship automation at a glance." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Jobs Found" value={metrics.jobsFound} icon={Briefcase} />
        <StatCard label="Applications Sent" value={metrics.applicationsSent} icon={Send} />
        <StatCard label="Manual Pending" value={metrics.manualApplications} icon={ClipboardList} />
        <StatCard label="Success Rate" value={`${metrics.successRate}%`} icon={TrendingUp} />
        <StatCard label="Avg Match Score" value={`${metrics.averageMatchScore}%`} icon={Target} />
        <StatCard label="CVs" value={metrics.cvCount} icon={FileText} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Daily activity</CardTitle>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted-foreground">
                No activity yet. Click “Run now” to start the pipeline.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="Found" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Sent" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Manual" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent applications</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.recentApplications.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No applications yet.</p>
            ) : (
              data.recentApplications.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2 border-b pb-2 last:border-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{a.job.title}</p>
                    <p className="truncate text-xs text-muted-foreground">{a.job.company}</p>
                  </div>
                  <ScoreBadge score={a.matchScore} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
