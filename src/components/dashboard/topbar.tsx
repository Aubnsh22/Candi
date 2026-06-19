"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/toast";
import { apiSend } from "@/lib/fetcher";
import { initials } from "@/lib/utils";
import { LogOut, Play, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";

interface Props {
  name?: string | null;
  email?: string | null;
}

export function Topbar({ name, email }: Props) {
  const { toast } = useToast();
  const router = useRouter();
  const [running, setRunning] = useState(false);

  async function runNow() {
    setRunning(true);
    try {
      const res = await apiSend<{
        jobsFound: number;
        applicationsSent: number;
        manualApplications: number;
      }>("/api/pipeline/run", "POST");
      toast({
        variant: "success",
        title: "Pipeline complete",
        description: `Found ${res.jobsFound} jobs · ${res.applicationsSent} sent · ${res.manualApplications} manual.`,
      });
      router.refresh();
    } catch (err) {
      toast({
        variant: "error",
        title: "Pipeline failed",
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setRunning(false);
    }
  }

  return (
    <header className="flex h-16 items-center justify-between border-b bg-background px-6">
      <div className="text-sm text-muted-foreground">
        Welcome back{name ? `, ${name.split(" ")[0]}` : ""} 👋
      </div>
      <div className="flex items-center gap-3">
        <Button onClick={runNow} disabled={running} size="sm" className="gap-2">
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          Run now
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="rounded-full outline-none">
              <Avatar>
                <AvatarFallback>{initials(name)}</AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="flex flex-col">
                <span className="font-medium">{name ?? "User"}</span>
                <span className="text-xs font-normal text-muted-foreground">{email}</span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => signOut({ callbackUrl: "/login" })}>
              <LogOut className="h-4 w-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
