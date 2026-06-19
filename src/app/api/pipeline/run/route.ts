import { ok, requireUser, enforceRateLimit, handler } from "@/lib/api";
import { runDailyForUser } from "@/lib/pipeline/daily";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Allow a signed-in user to run the daily pipeline for themselves on demand. */
export const POST = handler(async (req) => {
  const user = await requireUser();
  enforceRateLimit(req, "pipeline-run", 3, 60_000);
  const result = await runDailyForUser(user.id);
  return ok(result);
});
