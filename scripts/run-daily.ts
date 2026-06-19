/**
 * CLI entry point for the daily pipeline.
 * Use this with an OS cron / scheduler:  npm run cron:daily
 */
import { runDailyForAll } from "@/lib/pipeline/daily";

async function main() {
  console.log(`[cron] Daily pipeline started at ${new Date().toISOString()}`);
  const results = await runDailyForAll();
  const totals = results.reduce(
    (acc, r) => ({
      sent: acc.sent + r.applicationsSent,
      manual: acc.manual + r.manualApplications,
      found: acc.found + r.jobsFound,
    }),
    { sent: 0, manual: 0, found: 0 },
  );
  console.log(
    `[cron] Done. users=${results.length} found=${totals.found} sent=${totals.sent} manual=${totals.manual}`,
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("[cron] Daily pipeline crashed", err);
  process.exit(1);
});
