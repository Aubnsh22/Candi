import { prisma } from "@/lib/db";
import { fail, requireUser, handler } from "@/lib/api";
import { readFile } from "@/lib/storage";

export const runtime = "nodejs";

export const GET = handler(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await ctx.params;
  const cv = await prisma.cV.findUnique({ where: { id } });
  if (!cv || cv.userId !== user.id) return fail("CV not found", 404);

  const buffer = await readFile(cv.filePath);
  const contentType =
    cv.fileType === "pdf"
      ? "application/pdf"
      : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(cv.fileName)}"`,
    },
  });
});
