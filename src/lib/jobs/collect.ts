/**
 * Job collection orchestrator.
 * Runs all enabled collectors, de-duplicates results (within the batch and
 * against the database) and persists new jobs. Prioritizes jobs published in
 * the last 24h and ignores clearly outdated postings.
 */
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { contentHash, type Collector, type CollectedJob, type CollectorQuery } from "./types";
import { SampleCollector } from "./collectors/sample";
import { RekruteCollector } from "./collectors/rekrute";
import { EmploiCollector } from "./collectors/emploi";
import { LinkedInCollector } from "./collectors/linkedin";
import { IndeedCollector } from "./collectors/indeed";

const COLLECTORS: Collector[] = [
  new LinkedInCollector(),
  new IndeedCollector(),
  new RekruteCollector(),
  new EmploiCollector(),
  new SampleCollector(),
];

const MAX_AGE_DAYS = 21; // ignore postings older than this

export interface CollectResult {
  collected: number;
  inserted: number;
  duplicates: number;
  bySource: Record<string, number>;
}

export async function collectJobs(query: CollectorQuery): Promise<CollectResult> {
  const enabled = COLLECTORS.filter((c) => c.isEnabled());
  logger.info("Running job collectors", { collectors: enabled.map((c) => c.name) });

  const settled = await Promise.allSettled(
    enabled.map((c) => c.collect(query)),
  );

  const raw: CollectedJob[] = [];
  const bySource: Record<string, number> = {};
  settled.forEach((r, i) => {
    if (r.status === "fulfilled") {
      raw.push(...r.value);
      bySource[enabled[i].name] = r.value.length;
    } else {
      logger.warn("Collector failed", { collector: enabled[i].name, err: String(r.reason) });
      bySource[enabled[i].name] = 0;
    }
  });

  // Filter out outdated jobs and sort newest first (24h-priority).
  const cutoff = Date.now() - MAX_AGE_DAYS * 86400_000;
  const fresh = raw
    .filter((j) => !j.publishedAt || j.publishedAt.getTime() >= cutoff)
    .sort(
      (a, b) =>
        (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0),
    );

  // In-batch dedup by content hash.
  const seen = new Set<string>();
  const deduped: CollectedJob[] = [];
  for (const job of fresh) {
    const h = contentHash(job);
    if (seen.has(h)) continue;
    seen.add(h);
    deduped.push(job);
  }

  let inserted = 0;
  let duplicates = 0;

  for (const job of deduped) {
    const h = contentHash(job);
    try {
      // Skip if the exact source+externalId already exists.
      const existing = await prisma.job.findFirst({
        where: {
          OR: [
            { source: job.source, externalId: job.externalId },
            { contentHash: h },
          ],
        },
        select: { id: true },
      });
      if (existing) {
        duplicates++;
        continue;
      }
      await prisma.job.create({
        data: {
          externalId: job.externalId,
          source: job.source,
          company: job.company,
          title: job.title,
          description: job.description,
          skills: job.skills ?? [],
          location: job.location,
          country: job.country,
          recruiterEmail: job.recruiterEmail ?? null,
          applicationUrl: job.applicationUrl ?? null,
          internshipType: job.internshipType ?? null,
          language: job.language ?? null,
          publishedAt: job.publishedAt ?? new Date(),
          contentHash: h,
          status: "NEW",
        },
      });
      inserted++;
    } catch (err) {
      logger.warn("Failed to persist job", { externalId: job.externalId, err: String(err) });
    }
  }

  logger.info("Job collection complete", {
    collected: raw.length,
    inserted,
    duplicates,
  });

  return { collected: raw.length, inserted, duplicates, bySource };
}
