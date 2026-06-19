import { prisma } from "@/lib/db";
import { ok, requireUser, handler } from "@/lib/api";

export const runtime = "nodejs";

export const GET = handler(async (req) => {
  await requireUser();
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || undefined;
  const source = searchParams.get("source") || undefined;
  const q = searchParams.get("q")?.trim();
  const take = Math.min(Number(searchParams.get("take") || 100), 200);

  const jobs = await prisma.job.findMany({
    where: {
      ...(status ? { status: status as never } : {}),
      ...(source ? { source } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { company: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { publishedAt: "desc" },
    take,
  });
  return ok(jobs);
});
