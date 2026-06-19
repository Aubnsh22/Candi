import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Sparkles,
  FileText,
  Target,
  Send,
  MapPin,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { APP_NAME, MAX_DAILY_APPLICATIONS } from "@/lib/constants";

const features = [
  {
    icon: FileText,
    title: "Multi-CV intelligence",
    desc: "Upload AI, Data, Software or Full-Stack CVs. Candi analyzes each and builds a professional profile.",
  },
  {
    icon: Target,
    title: "Smart matching",
    desc: "Every internship is scored on skills, technology, location, education and language. Only 85%+ matches pass.",
  },
  {
    icon: Send,
    title: "Auto & manual apply",
    desc: "If a recruiter email exists, Candi applies for you. Otherwise it prepares everything in your dashboard.",
  },
  {
    icon: Sparkles,
    title: "Tailored cover letters",
    desc: "Unique, one-page cover letters generated from the job description and your best matching CV.",
  },
  {
    icon: MapPin,
    title: "Morocco & beyond",
    desc: "Focused on Morocco with France, Belgium and Canada support. Cities, remote and internship types covered.",
  },
  {
    icon: ShieldCheck,
    title: "Quality over quantity",
    desc: `A hard cap of ${MAX_DAILY_APPLICATIONS} applications per day — only the best opportunities, never spam.`,
  },
];

const steps = [
  "Create your account",
  "Upload one or more CVs",
  "Set your preferences & cities",
  "Candi searches every morning at 08:00",
  "Best matches get applied or queued",
  "Receive your daily summary",
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Nav */}
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-lg">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              C
            </span>
            {APP_NAME}
          </div>
          <nav className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost">Sign in</Button>
            </Link>
            <Link href="/register">
              <Button>Get started</Button>
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="container flex flex-col items-center py-24 text-center">
        <span className="mb-4 inline-flex items-center gap-2 rounded-full border bg-secondary px-4 py-1.5 text-sm font-medium">
          <Sparkles className="h-4 w-4 text-primary" />
          AI-powered internship automation
        </span>
        <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight sm:text-6xl">
          Land the right internship,{" "}
          <span className="text-primary">on autopilot.</span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-muted-foreground">
          {APP_NAME} finds internships every morning, matches them to your best CV,
          writes a tailored cover letter and applies for you — only to highly
          relevant positions.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/register">
            <Button size="lg" className="gap-2">
              Start free <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link href="/login">
            <Button size="lg" variant="outline">
              I already have an account
            </Button>
          </Link>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Built for AI, Data Science, ML, Software & Full-Stack students.
        </p>
      </section>

      {/* Features */}
      <section className="container py-16">
        <h2 className="mb-10 text-center text-3xl font-bold">Everything you need to apply smarter</h2>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <Card key={f.title} className="transition-shadow hover:shadow-md">
              <CardContent className="p-6">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <f.icon className="h-6 w-6" />
                </div>
                <h3 className="mb-2 font-semibold">{f.title}</h3>
                <p className="text-sm text-muted-foreground">{f.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-t bg-secondary/30 py-16">
        <div className="container">
          <h2 className="mb-10 text-center text-3xl font-bold">How it works</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {steps.map((s, i) => (
              <div key={s} className="flex items-start gap-4 rounded-lg border bg-background p-5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {i + 1}
                </span>
                <p className="font-medium">{s}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container py-24 text-center">
        <h2 className="text-3xl font-bold">Ready to automate your internship hunt?</h2>
        <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
          Join students across Morocco, France, Belgium and Canada applying smarter with {APP_NAME}.
        </p>
        <Link href="/register" className="mt-8 inline-block">
          <Button size="lg" className="gap-2">
            Create your account <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </section>

      <footer className="border-t py-8">
        <div className="container text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} {APP_NAME}. AI internship application platform.
        </div>
      </footer>
    </div>
  );
}
