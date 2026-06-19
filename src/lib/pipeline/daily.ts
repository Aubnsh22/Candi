/**
 * Daily pipeline — the heart of Candi.
 *
 * For each user (or one targeted user):
 *   1. Collect fresh jobs into the global pool.
 *   2. Score every unprocessed job against the user's best CV.
 *   3. Keep only jobs at/above the user's minimum match score (>= 85).
 *   4. Sort by score and cap at the user's max daily applications (<= 15).
 *      The cap is a MAXIMUM, not a target — fewer good jobs => fewer applies.
 *   5. If a recruiter email exists -> auto-apply (cover letter + email).
 *      Otherwise -> add to the Manual Applications dashboard.
 *   6. Generate a daily report and send a summary email.
 */
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { audit } from "@/lib/logger";
import { collectJobs } from "@/lib/jobs/collect";
import { selectBestCv } from "@/lib/ai/cv-selection";
import { explainMatch } from "@/lib/ai/matching";
import { generateCoverLetter } from "@/lib/ai/cover-letter";
import { sendEmail } from "@/lib/email";
import { MAX_DAILY_APPLICATIONS } from "@/lib/constants";
import type { Job, Preference, Profile, User } from "@prisma/client";

export interface UserPipelineResult {
  userId: string;
  email: string;
  jobsFound: number;
  jobsProcessed: number;
  applicationsSent: number;
  manualApplications: number;
  averageMatchScore: number;
  rejected: number;
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function runDailyForUser(userId: string): Promise<UserPipelineResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { preference: true },
  });
  if (!user) throw new Error(`User ${userId} not found`);

  const preference = user.preference;
  const profiles = await prisma.profile.findMany({
    where: { userId, isValidated: true },
  });

  // Fall back to all analyzed profiles if none are explicitly validated yet.
  const usableProfiles = profiles.length
    ? profiles
    : await prisma.profile.findMany({ where: { userId } });

  const result: UserPipelineResult = {
    userId,
    email: user.email,
    jobsFound: 0,
    jobsProcessed: 0,
    applicationsSent: 0,
    manualApplications: 0,
    averageMatchScore: 0,
    rejected: 0,
  };

  // 1. Collect jobs.
  const collect = await collectJobs({
    keywords: preference?.keywords ?? [],
    cities: preference?.cities ?? [],
    countries: preference?.countries ?? [],
    internshipTypes: preference?.internshipTypes ?? [],
    since: new Date(Date.now() - 86400_000),
  });
  result.jobsFound = collect.inserted;

  if (usableProfiles.length === 0) {
    logger.warn("No profiles for user; skipping matching", { userId });
    await writeReport(userId, result, []);
    return result;
  }

  // 2. Candidate jobs: not yet applied/manual for this user.
  const processedJobIds = new Set(
    (
      await prisma.application.findMany({ where: { userId }, select: { jobId: true } })
    )
      .map((a) => a.jobId)
      .concat(
        (
          await prisma.manualApplication.findMany({
            where: { userId },
            select: { jobId: true },
          })
        ).map((m) => m.jobId),
      ),
  );

  const candidateJobs = await prisma.job.findMany({
    where: { id: { notIn: Array.from(processedJobIds) } },
    orderBy: { publishedAt: "desc" },
    take: 300,
  });

  const minScore = preference?.minMatchScore ?? 85;
  const dailyCap = Math.min(
    preference?.maxDailyApplications ?? MAX_DAILY_APPLICATIONS,
    MAX_DAILY_APPLICATIONS,
  );
  const autoApply = preference?.autoApply ?? true;

  // 3 & 4. Score, threshold, sort, cap.
  const scored: {
    job: Job;
    selection: NonNullable<ReturnType<typeof selectBestCv>>;
  }[] = [];

  for (const job of candidateJobs) {
    const selection = selectBestCv(usableProfiles, job, preference);
    if (!selection) continue;
    result.jobsProcessed++;
    if (selection.match.score >= minScore) {
      scored.push({ job, selection });
    } else {
      result.rejected++;
    }
  }

  scored.sort((a, b) => b.selection.match.score - a.selection.match.score);
  const chosen = scored.slice(0, dailyCap);

  // 5. Apply / queue manual.
  const scoreSum: number[] = [];
  for (const { job, selection } of chosen) {
    const { profile, match } = selection;
    scoreSum.push(match.score);

    // Persist the match record.
    await prisma.jobMatch.upsert({
      where: { jobId_userId: { jobId: job.id, userId } },
      update: {
        score: match.score,
        skillsScore: match.skillsScore,
        technologyScore: match.technologyScore,
        locationScore: match.locationScore,
        educationScore: match.educationScore,
        languageScore: match.languageScore,
        reasons: match.reasons,
        cvId: profile.cvId,
      },
      create: {
        jobId: job.id,
        userId,
        cvId: profile.cvId,
        score: match.score,
        skillsScore: match.skillsScore,
        technologyScore: match.technologyScore,
        locationScore: match.locationScore,
        educationScore: match.educationScore,
        languageScore: match.languageScore,
        reasons: match.reasons,
      },
    });

    const coverLetter = await generateCoverLetter({
      job,
      profile,
      user: { name: user.name, email: user.email },
      language: job.language ?? undefined,
    });

    const cv = await prisma.cV.findUnique({ where: { id: profile.cvId } });

    if (job.recruiterEmail && autoApply) {
      // CASE A — auto apply by email.
      const subject = `Application for ${job.title} — ${user.name ?? user.email}`;
      const send = await sendEmail({
        to: job.recruiterEmail,
        replyTo: user.email,
        subject,
        text: coverLetter,
        attachments:
          cv && cv.filePath
            ? [{ filename: cv.fileName, path: cv.filePath }]
            : undefined,
      });

      await prisma.application.upsert({
        where: { userId_jobId: { userId, jobId: job.id } },
        update: {},
        create: {
          userId,
          jobId: job.id,
          cvId: profile.cvId,
          mode: "AUTOMATIC",
          status: send.sent ? "SENT" : send.skipped ? "PENDING" : "FAILED",
          matchScore: match.score,
          recruiterEmail: job.recruiterEmail,
          coverLetter,
          emailSubject: subject,
          sentAt: send.sent ? new Date() : null,
          error: send.error,
        },
      });
      await prisma.job.update({ where: { id: job.id }, data: { status: "APPLIED" } });
      if (send.sent || send.skipped) result.applicationsSent++;
    } else {
      // CASE B — no recruiter email: manual dashboard.
      await prisma.manualApplication.upsert({
        where: { userId_jobId: { userId, jobId: job.id } },
        update: {},
        create: {
          userId,
          jobId: job.id,
          cvId: profile.cvId,
          matchScore: match.score,
          coverLetter,
          applicationUrl: job.applicationUrl,
          recommendedCvLabel: cv?.label,
          status: "PENDING",
        },
      });
      await prisma.job.update({ where: { id: job.id }, data: { status: "MANUAL" } });
      result.manualApplications++;
    }
  }

  result.averageMatchScore = scoreSum.length
    ? Math.round(scoreSum.reduce((a, b) => a + b, 0) / scoreSum.length)
    : 0;

  // 6. Report + summary email.
  await writeReport(userId, result, chosen.map((c) => ({
    company: c.job.company,
    title: c.job.title,
    score: c.selection.match.score,
    mode: c.job.recruiterEmail && autoApply ? "AUTOMATIC" : "MANUAL",
    url: c.job.applicationUrl,
  })));

  await sendSummary(user, result);
  await audit({
    userId,
    action: "DAILY_PIPELINE",
    metadata: { ...result },
  });

  return result;
}

async function writeReport(
  userId: string,
  result: UserPipelineResult,
  details: unknown[],
) {
  const date = startOfToday();
  const summary = `Jobs Found: ${result.jobsFound} · Auto Applications: ${result.applicationsSent} · Manual: ${result.manualApplications} · Avg score: ${result.averageMatchScore}%`;
  await prisma.report.upsert({
    where: { userId_date: { userId, date } },
    update: {
      jobsFound: result.jobsFound,
      jobsProcessed: result.jobsProcessed,
      applicationsSent: result.applicationsSent,
      manualApplications: result.manualApplications,
      averageMatchScore: result.averageMatchScore,
      summary,
      details: details as object,
    },
    create: {
      userId,
      date,
      jobsFound: result.jobsFound,
      jobsProcessed: result.jobsProcessed,
      applicationsSent: result.applicationsSent,
      manualApplications: result.manualApplications,
      averageMatchScore: result.averageMatchScore,
      summary,
      details: details as object,
    },
  });
}

async function sendSummary(
  user: Pick<User, "email" | "name">,
  result: UserPipelineResult,
) {
  const lines = [
    `Hi ${user.name ?? "there"},`,
    "",
    "Here is your Candi daily summary:",
    "",
    `• Jobs found: ${result.jobsFound}`,
    `• Applications sent automatically: ${result.applicationsSent}`,
    `• Manual applications required: ${result.manualApplications}`,
    `• Average match score: ${result.averageMatchScore}%`,
    "",
    result.manualApplications > 0
      ? "Open your Manual Applications dashboard to finish the applications that need your action."
      : "All matching opportunities were handled automatically. 🎉",
    "",
    "— Candi",
  ];
  await sendEmail({
    to: user.email,
    subject: `Candi daily summary — ${result.applicationsSent + result.manualApplications} opportunities`,
    text: lines.join("\n"),
  });
}

/** Run the pipeline for all users (used by the cron job). */
export async function runDailyForAll(): Promise<UserPipelineResult[]> {
  const users = await prisma.user.findMany({ select: { id: true } });
  const results: UserPipelineResult[] = [];
  for (const u of users) {
    try {
      results.push(await runDailyForUser(u.id));
    } catch (err) {
      logger.error("Daily pipeline failed for user", { userId: u.id, err: String(err) });
    }
  }
  return results;
}
