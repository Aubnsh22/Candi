/**
 * CV analysis: turns extracted CV text into a structured professional profile.
 * Uses Groq when available, with a deterministic fallback so the platform
 * works even without an AI key.
 */
import { completeJson } from "./groq";
import {
  detectFocusAreas,
  extractTerms,
  uniqueMerge,
} from "./taxonomy";
import type { CvAnalysisResult } from "@/types";

const SYSTEM = `You are an expert technical recruiter and CV analyst.
Analyze the candidate CV and extract a structured profile.
Return STRICT JSON with this exact shape:
{
  "title": string,                // short professional title, e.g. "AI / Machine Learning"
  "summary": string,              // 2-3 sentence professional summary
  "skills": string[],
  "technologies": string[],
  "programmingLanguages": string[],
  "frameworks": string[],
  "projects": [{ "name": string, "description": string, "technologies": string[] }],
  "education": [{ "degree": string, "institution": string, "year": string }],
  "certifications": string[],
  "languages": string[],          // spoken languages
  "experienceYears": number,
  "experience": [{ "role": string, "company": string, "period": string, "description": string }],
  "focusAreas": string[]          // main domains, e.g. ["Artificial Intelligence","Machine Learning"]
}
Be accurate, concise and never invent information that is not in the CV.`;

export async function analyzeCv(text: string): Promise<CvAnalysisResult> {
  const trimmed = text.slice(0, 12000);

  const ai = await completeJson<Partial<CvAnalysisResult>>({
    system: SYSTEM,
    user: `CV TEXT:\n"""${trimmed}"""`,
    temperature: 0.2,
    maxTokens: 2200,
  });

  const deterministic = deterministicAnalysis(text);

  if (!ai) return deterministic;

  // Merge AI output with deterministic extraction to maximize coverage.
  return {
    title: ai.title?.trim() || deterministic.title,
    summary: ai.summary?.trim() || deterministic.summary,
    skills: uniqueMerge(ai.skills ?? [], deterministic.skills),
    technologies: uniqueMerge(ai.technologies ?? [], deterministic.technologies),
    programmingLanguages: uniqueMerge(
      ai.programmingLanguages ?? [],
      deterministic.programmingLanguages,
    ),
    frameworks: uniqueMerge(ai.frameworks ?? [], deterministic.frameworks),
    projects: (ai.projects?.length ? ai.projects : deterministic.projects) ?? [],
    education: (ai.education?.length ? ai.education : deterministic.education) ?? [],
    certifications: uniqueMerge(
      ai.certifications ?? [],
      deterministic.certifications,
    ),
    languages: uniqueMerge(ai.languages ?? [], deterministic.languages),
    experienceYears:
      typeof ai.experienceYears === "number"
        ? ai.experienceYears
        : deterministic.experienceYears,
    experience: (ai.experience?.length
      ? ai.experience
      : deterministic.experience) ?? [],
    focusAreas: uniqueMerge(ai.focusAreas ?? [], deterministic.focusAreas),
  };
}

/** Pure heuristic analysis used as a fallback and to enrich AI output. */
export function deterministicAnalysis(text: string): CvAnalysisResult {
  const terms = extractTerms(text);
  const focusAreas = detectFocusAreas(text);
  const languages = detectSpokenLanguages(text);

  const title = focusAreas[0] ?? "Software Engineering";
  const summary = buildSummary(focusAreas, terms.all);

  return {
    title,
    summary,
    skills: terms.all,
    technologies: terms.technologies,
    programmingLanguages: terms.programmingLanguages,
    frameworks: terms.frameworks,
    projects: [],
    education: [],
    certifications: [],
    languages,
    experienceYears: 0,
    experience: [],
    focusAreas,
  };
}

function buildSummary(focusAreas: string[], terms: string[]): string {
  if (focusAreas.length === 0) {
    return `This CV covers technologies such as ${terms.slice(0, 5).join(", ") || "various tools"}.`;
  }
  const top = focusAreas.slice(0, 3).join(", ");
  const tech = terms.slice(0, 5).join(", ");
  return `This CV is mainly focused on ${top}${tech ? `, with hands-on experience in ${tech}` : ""}.`;
}

function detectSpokenLanguages(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  const map: Record<string, string> = {
    french: "French",
    français: "French",
    english: "English",
    anglais: "English",
    arabic: "Arabic",
    arabe: "Arabic",
    spanish: "Spanish",
    espagnol: "Spanish",
    german: "German",
    allemand: "German",
  };
  for (const [needle, label] of Object.entries(map)) {
    if (lower.includes(needle) && !found.includes(label)) found.push(label);
  }
  return found;
}
