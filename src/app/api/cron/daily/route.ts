import { NextResponse } from "next/server";
import { runDailyForAll } from "@/lib/pipeline/daily";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";
export const maxDuration = 300; // seconds (Vercel)
export const dynamic = "force-dynamic";

/**
 * Daily cron endpoint. Protected by CRON_SECRET.
 * Trigger via Vercel Cron, GitHub Actions, or any scheduler:
 *   GET /api/cron/daily   with header  Authorization: Bearer <CRON_SECRET>
 *   (Vercel Cron sends this header automatically when configured.)
 */
async function run(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  const url = new URL(req.url);
  const token = auth?.replace("Bearer ", "") || url.searchParams.get("secret");

  if (!secret || token !== secret) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  logger.info("Cron daily triggered");
  const results = await runDailyForAll();
  const totals = results.reduce(
    (acc, r) => ({
      found: acc.found + r.jobsFound,
      sent: acc.sent + r.applicationsSent,
      manual: acc.manual + r.manualApplications,
    }),
    { found: 0, sent: 0, manual: 0 },
  );

  return NextResponse.json({
    success: true,
    data: { users: results.length, ...totals, results },
  });
}

export const GET = run;
export const POST = run;
