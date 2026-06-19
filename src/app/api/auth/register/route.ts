import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { registerSchema } from "@/lib/validations";
import { ok, fail, parseBody, enforceRateLimit, handler } from "@/lib/api";
import { audit } from "@/lib/logger";
import {
  DEFAULT_DAILY_APPLICATIONS,
  DEFAULT_MIN_MATCH_SCORE,
} from "@/lib/constants";

export const runtime = "nodejs";

export const POST = handler(async (req) => {
  enforceRateLimit(req, "register", 5, 60_000);
  const body = await parseBody(req, registerSchema);

  const email = body.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return fail("An account with this email already exists", 409);

  const passwordHash = await bcrypt.hash(body.password, 10);
  const user = await prisma.user.create({
    data: {
      email,
      name: body.name,
      passwordHash,
      preference: {
        create: {
          minMatchScore: DEFAULT_MIN_MATCH_SCORE,
          maxDailyApplications: DEFAULT_DAILY_APPLICATIONS,
          languages: ["French", "English"],
          countries: ["Morocco"],
        },
      },
    },
    select: { id: true, email: true, name: true },
  });

  await audit({ userId: user.id, action: "USER_REGISTER", entity: "User", entityId: user.id });
  return ok({ user });
});
