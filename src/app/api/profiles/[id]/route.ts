import { prisma } from "@/lib/db";
import { ok, fail, requireUser, parseBody, handler } from "@/lib/api";
import { profileUpdateSchema } from "@/lib/validations";
import { audit } from "@/lib/logger";

export const runtime = "nodejs";

export const GET = handler(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const profile = await prisma.profile.findUnique({
    where: { id },
    include: { cv: true },
  });
  if (!profile || profile.userId !== user.id) return fail("Profile not found", 404);
  return ok(profile);
});

export const PATCH = handler(async (req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const profile = await prisma.profile.findUnique({ where: { id } });
  if (!profile || profile.userId !== user.id) return fail("Profile not found", 404);

  const body = await parseBody(req, profileUpdateSchema);
  const updated = await prisma.profile.update({
    where: { id },
    data: {
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.summary !== undefined ? { summary: body.summary } : {}),
      ...(body.isValidated !== undefined ? { isValidated: body.isValidated } : {}),
      ...(body.focusAreas !== undefined ? { focusAreas: body.focusAreas } : {}),
      ...(body.skills !== undefined ? { skills: body.skills } : {}),
    },
  });

  if (body.isValidated !== undefined) {
    await prisma.cV.update({
      where: { id: profile.cvId },
      data: { isValidated: body.isValidated, status: body.isValidated ? "VALIDATED" : "ANALYZED" },
    });
  }

  await audit({ userId: user.id, action: "PROFILE_UPDATE", entity: "Profile", entityId: id });
  return ok(updated);
});
