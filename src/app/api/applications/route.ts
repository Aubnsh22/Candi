import { prisma } from "@/lib/db";
import { ok, requireUser, handler } from "@/lib/api";

export const runtime = "nodejs";

export const GET = handler(async () => {
  const user = await requireUser();
  const applications = await prisma.application.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      job: { select: { id: true, company: true, title: true, location: true, source: true, applicationUrl: true } },
      cv: { select: { id: true, label: true } },
    },
  });
  return ok(applications);
});
