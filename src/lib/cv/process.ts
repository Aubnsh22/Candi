/**
 * End-to-end CV processing: extract text, analyze it into a profile,
 * and persist both the CV update and the Profile.
 */
import { prisma } from "@/lib/db";
import { logger } from "@/lib/logger";
import { extractText, type SupportedFileType } from "./extract";
import { analyzeCv } from "@/lib/ai/cv-analysis";
import { readFile } from "@/lib/storage";

export async function processCv(cvId: string): Promise<void> {
  const cv = await prisma.cV.findUnique({ where: { id: cvId } });
  if (!cv) throw new Error("CV not found");

  await prisma.cV.update({ where: { id: cvId }, data: { status: "PROCESSING" } });

  try {
    const buffer = await readFile(cv.filePath);
    const text = await extractText(buffer, cv.fileType as SupportedFileType);

    if (!text || text.trim().length < 30) {
      throw new Error("Could not extract meaningful text from the CV");
    }

    const analysis = await analyzeCv(text);

    await prisma.cV.update({
      where: { id: cvId },
      data: { extractedText: text, status: "ANALYZED" },
    });

    await prisma.profile.upsert({
      where: { cvId },
      update: {
        title: analysis.title,
        summary: analysis.summary,
        skills: analysis.skills,
        technologies: analysis.technologies,
        programmingLanguages: analysis.programmingLanguages,
        frameworks: analysis.frameworks,
        projects: analysis.projects as object,
        education: analysis.education as object,
        certifications: analysis.certifications,
        languages: analysis.languages,
        experienceYears: analysis.experienceYears,
        experience: analysis.experience as object,
        focusAreas: analysis.focusAreas,
      },
      create: {
        userId: cv.userId,
        cvId,
        title: analysis.title,
        summary: analysis.summary,
        skills: analysis.skills,
        technologies: analysis.technologies,
        programmingLanguages: analysis.programmingLanguages,
        frameworks: analysis.frameworks,
        projects: analysis.projects as object,
        education: analysis.education as object,
        certifications: analysis.certifications,
        languages: analysis.languages,
        experienceYears: analysis.experienceYears,
        experience: analysis.experience as object,
        focusAreas: analysis.focusAreas,
      },
    });

    logger.info("CV processed", { cvId, title: analysis.title });
  } catch (err) {
    logger.error("CV processing failed", { cvId, err: String(err) });
    await prisma.cV.update({ where: { id: cvId }, data: { status: "FAILED" } });
    throw err;
  }
}
