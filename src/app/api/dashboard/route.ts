import { prisma } from "@/lib/db";
import { ok, requireUser, handler } from "@/lib/api";

export const runtime = "nodejs";

export const GET = handler(async () => {
  const user = await requireUser();
  const userId = user.id;

  const [
    totalJobs,
    applicationsSent,
    applicationsResponded,
    manualPending,
    cvCount,
    matchAgg,
    recentApplications,
    reports,
  ] = await Promise.all([
    prisma.job.count(),
    prisma.application.count({ where: { userId, status: "SENT" } }),
    prisma.application.count({ where: { userId, status: "RESPONDED" } }),
    prisma.manualApplication.count({ where: { userId, status: "PENDING" } }),
    prisma.cV.count({ where: { userId } }),
    prisma.jobMatch.aggregate({ where: { userId }, _avg: { score: true } }),
    prisma.application.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { job: { select: { company: true, title: true } } },
    }),
    prisma.report.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: 14,
    }),
  ]);

  const totalApplications = applicationsSent + (await prisma.application.count({ where: { userId, status: { in: ["FAILED", "PENDING", "REJECTED"] } } }));
  const successRate =
    applicationsSent > 0
      ? Math.round((applicationsResponded / applicationsSent) * 100)
      : 0;

  return ok({
    metrics: {
      jobsFound: totalJobs,
      applicationsSent,
      manualApplications: manualPending,
      successRate,
      averageMatchScore: Math.round(matchAgg._avg.score ?? 0),
      cvCount,
      totalApplications,
    },
    recentApplications,
    daily: reports
      .slice()
      .reverse()
      .map((r) => ({
        date: r.date,
        jobsFound: r.jobsFound,
        applicationsSent: r.applicationsSent,
        manualApplications: r.manualApplications,
        averageMatchScore: r.averageMatchScore,
      })),
  });
});
