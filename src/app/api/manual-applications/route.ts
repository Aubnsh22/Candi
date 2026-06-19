import { prisma } from "@/lib/db";
import { ok, requireUser, handler } from "@/lib/api";

export const runtime = "nodejs";

export const GET = handler(async () => {
  const user = await requireUser();
  const items = await prisma.manualApplication.findMany({
    where: { userId: user.id },
    orderBy: [{ status: "asc" }, { matchScore: "desc" }],
    include: {
      job: {
        select: {
          id: true,
          company: true,
          title: true,
          location: true,
          source: true,
          applicationUrl: true,
          description: true,
        },
      },
      cv: { select: { id: true, label: true } },
    },
  });
  return ok(items);
});
