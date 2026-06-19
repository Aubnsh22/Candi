import { prisma } from "@/lib/db";
import { ok, requireUser, parseBody, handler } from "@/lib/api";
import { preferenceSchema } from "@/lib/validations";
import { audit } from "@/lib/logger";

export const runtime = "nodejs";

export const GET = handler(async () => {
  const user = await requireUser();
  let pref = await prisma.preference.findUnique({ where: { userId: user.id } });
  if (!pref) {
    pref = await prisma.preference.create({ data: { userId: user.id } });
  }
  return ok(pref);
});

export const PUT = handler(async (req) => {
  const user = await requireUser();
  const body = await parseBody(req, preferenceSchema);

  const pref = await prisma.preference.upsert({
    where: { userId: user.id },
    update: { ...body },
    create: { userId: user.id, ...body },
  });

  await audit({ userId: user.id, action: "PREFERENCES_UPDATE", entity: "Preference" });
  return ok(pref);
});
