import { prisma } from "@/lib/db";
import { ok, fail, requireUser, handler } from "@/lib/api";
import { processCv } from "@/lib/cv/process";
import { audit } from "@/lib/logger";

export const runtime = "nodejs";

export const POST = handler(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const cv = await prisma.cV.findUnique({ where: { id } });
  if (!cv || cv.userId !== user.id) return fail("CV not found", 404);

  await processCv(id);
  await audit({ userId: user.id, action: "CV_REANALYZE", entity: "CV", entityId: id });
  const result = await prisma.cV.findUnique({ where: { id }, include: { profile: true } });
  return ok(result);
});
