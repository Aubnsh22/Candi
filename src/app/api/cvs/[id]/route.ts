import { prisma } from "@/lib/db";
import { ok, fail, requireUser, parseBody, handler } from "@/lib/api";
import { cvLabelSchema } from "@/lib/validations";
import { deleteFile } from "@/lib/storage";
import { audit } from "@/lib/logger";
import { z } from "zod";

export const runtime = "nodejs";

const patchSchema = cvLabelSchema.partial().extend({
  isValidated: z.boolean().optional(),
});

async function ownCv(userId: string, id: string) {
  const cv = await prisma.cV.findUnique({ where: { id }, include: { profile: true } });
  if (!cv || cv.userId !== userId) return null;
  return cv;
}

export const GET = handler(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const cv = await ownCv(user.id, id);
  if (!cv) return fail("CV not found", 404);
  return ok(cv);
});

export const PATCH = handler(async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const cv = await ownCv(user.id, id);
  if (!cv) return fail("CV not found", 404);

  const body = await parseBody(req, patchSchema);
  const updated = await prisma.cV.update({
    where: { id },
    data: {
      ...(body.label ? { label: body.label } : {}),
      ...(body.isValidated !== undefined
        ? { isValidated: body.isValidated, status: body.isValidated ? "VALIDATED" : "ANALYZED" }
        : {}),
    },
  });

  // Keep the profile validation flag in sync.
  if (body.isValidated !== undefined && cv.profile) {
    await prisma.profile.update({
      where: { cvId: id },
      data: { isValidated: body.isValidated },
    });
  }

  await audit({ userId: user.id, action: "CV_UPDATE", entity: "CV", entityId: id });
  return ok(updated);
});

export const DELETE = handler(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const cv = await ownCv(user.id, id);
  if (!cv) return fail("CV not found", 404);

  await deleteFile(cv.filePath);
  await prisma.cV.delete({ where: { id } });
  await audit({ userId: user.id, action: "CV_DELETE", entity: "CV", entityId: id });
  return ok({ deleted: true });
});
