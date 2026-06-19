import { prisma } from "@/lib/db";
import { ok, requireUser, handler } from "@/lib/api";

export const runtime = "nodejs";

export const GET = handler(async () => {
  const user = await requireUser();
  const profiles = await prisma.profile.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { cv: { select: { id: true, label: true, fileName: true, status: true } } },
  });
  return ok(profiles);
});
