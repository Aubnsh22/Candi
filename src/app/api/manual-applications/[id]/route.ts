import { prisma } from "@/lib/db";
import { ok, fail, requireUser, parseBody, handler } from "@/lib/api";
import { manualStatusSchema } from "@/lib/validations";
import { audit } from "@/lib/logger";

export const runtime = "nodejs";

export const PATCH = handler(async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const item = await prisma.manualApplication.findUnique({ where: { id } });
  if (!item || item.userId !== user.id) return fail("Not found", 404);

  const { status } = await parseBody(req, manualStatusSchema);
  const updated = await prisma.manualApplication.update({
    where: { id },
    data: { status },
  });
  await audit({
    userId: user.id,
    action: "MANUAL_APPLICATION_UPDATE",
    entity: "ManualApplication",
    entityId: id,
    metadata: { status },
  });
  return ok(updated);
});
