import { prisma } from "@/lib/db";
import { ok, requireUser, handler } from "@/lib/api";

export const runtime = "nodejs";

export const GET = handler(async () => {
  const user = await requireUser();
  const reports = await prisma.report.findMany({
    where: { userId: user.id },
    orderBy: { date: "desc" },
    take: 60,
  });
  return ok(reports);
});
