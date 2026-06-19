import { prisma } from "@/lib/db";
import { ok, fail, requireUser, enforceRateLimit, handler } from "@/lib/api";
import { detectFileType } from "@/lib/cv/extract";
import { saveFile } from "@/lib/storage";
import { processCv } from "@/lib/cv/process";
import { audit } from "@/lib/logger";

export const runtime = "nodejs";

const MAX_MB = Number(process.env.MAX_UPLOAD_SIZE_MB || 10);

export const GET = handler(async () => {
  const user = await requireUser();
  const cvs = await prisma.cV.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { profile: { select: { id: true, title: true, focusAreas: true } } },
  });
  return ok(cvs);
});

export const POST = handler(async (req) => {
  const user = await requireUser();
  enforceRateLimit(req, "cv-upload", 20, 60_000);

  const form = await req.formData();
  const file = form.get("file");
  const label = (form.get("label") as string)?.trim();

  if (!(file instanceof File)) return fail("No file uploaded", 400);
  if (!label || label.length < 2) return fail("A CV label is required", 422);

  const fileType = detectFileType(file.name, file.type);
  if (!fileType) return fail("Only PDF and DOCX files are supported", 422);

  const sizeMb = file.size / (1024 * 1024);
  if (sizeMb > MAX_MB) return fail(`File exceeds ${MAX_MB}MB limit`, 413);
  if (file.size === 0) return fail("File is empty", 422);

  const buffer = Buffer.from(await file.arrayBuffer());
  const { filePath } = await saveFile(user.id, file.name, buffer);

  const cv = await prisma.cV.create({
    data: {
      userId: user.id,
      label,
      fileName: file.name,
      filePath,
      fileType,
      fileSize: file.size,
      status: "UPLOADED",
    },
  });

  await audit({ userId: user.id, action: "CV_UPLOAD", entity: "CV", entityId: cv.id });

  // Process synchronously so the user sees the analysis immediately.
  try {
    await processCv(cv.id);
  } catch {
    // status set to FAILED inside processCv; surface the record anyway.
  }

  const result = await prisma.cV.findUnique({
    where: { id: cv.id },
    include: { profile: true },
  });
  return ok(result);
});
