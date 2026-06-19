/**
 * AI matching engine.
 * Computes a 0-100 match score between a candidate profile and a job using
 * the weighted criteria from the product spec:
 *   Skills 40% | Technology 25% | Location 15% | Education 10% | Language 10%
 * A deterministic core guarantees consistent scoring; Groq is used to enrich
 * the human-readable explanation when available.
 */
import { MATCH_WEIGHTS } from "@/lib/constants";
import { extractTerms } from "./taxonomy";
import { complete } from "./groq";
import type { MatchBreakdown } from "@/types";
import type { Job, Preference, Profile } from "@prisma/client";

function overlapRatio(a: string[], b: string[]): { ratio: number; matched: string[] } {
  if (a.length === 0) return { ratio: 0, matched: [] };
  const setB = new Set(b.map((x) => x.toLowerCase()));
  const matched = a.filter((x) => setB.has(x.toLowerCase()));
  return { ratio: matched.length / a.length, matched };
}

interface ScoreArgs {
  job: Job;
  profile: Profile;
  preference: Preference | null;
}

export interface RawMatch extends MatchBreakdown {
  matchedSkills: string[];
  matchedTech: string[];
}

export function scoreMatch({ job, profile, preference }: ScoreArgs): RawMatch {
  const jobText = `${job.title}\n${job.description}`;
  const jobTerms = extractTerms(jobText);
  const jobSkills = job.skills.length ? job.skills : jobTerms.all;

  // ----- Skills (40%) -----
  // How many of the job's required skills the candidate covers.
  const candidateSkills = uniqueLower([
    ...profile.skills,
    ...profile.technologies,
    ...profile.frameworks,
    ...profile.programmingLanguages,
  ]);
  const skills = overlapRatio(jobSkills, candidateSkills);
  const skillsScore = Math.round(skills.ratio * 100);

  // ----- Technology (25%) -----
  const candidateTech = uniqueLower([
    ...profile.technologies,
    ...profile.frameworks,
    ...profile.programmingLanguages,
  ]);
  const tech = overlapRatio(jobTerms.all, candidateTech);
  const technologyScore = jobTerms.all.length
    ? Math.round(tech.ratio * 100)
    : skillsScore; // fall back to skills signal if job lists no tech

  // ----- Location (15%) -----
  const locationScore = scoreLocation(job, preference);

  // ----- Education (10%) -----
  const educationScore = scoreEducation(job, profile);

  // ----- Language (10%) -----
  const languageScore = scoreLanguage(job, profile, preference);

  const score = Math.round(
    (skillsScore * MATCH_WEIGHTS.skills +
      technologyScore * MATCH_WEIGHTS.technology +
      locationScore * MATCH_WEIGHTS.location +
      educationScore * MATCH_WEIGHTS.education +
      languageScore * MATCH_WEIGHTS.language) /
      100,
  );

  const reasons = buildReasons({
    matchedSkills: skills.matched,
    matchedTech: tech.matched,
    locationScore,
    languageScore,
    job,
    profile,
  });

  return {
    score: clamp(score),
    skillsScore: clamp(skillsScore),
    technologyScore: clamp(technologyScore),
    locationScore: clamp(locationScore),
    educationScore: clamp(educationScore),
    languageScore: clamp(languageScore),
    reasons,
    explanation: "",
    matchedSkills: skills.matched,
    matchedTech: tech.matched,
  };
}

function scoreLocation(job: Job, preference: Preference | null): number {
  if (!preference) return 60;
  const loc = (job.location ?? "").toLowerCase();
  const country = (job.country ?? "").toLowerCase();

  const cityMatch = preference.cities.some((c) => loc.includes(c.toLowerCase()));
  const remoteWanted = preference.cities.some((c) => c.toLowerCase() === "remote");
  const isRemote = loc.includes("remote") || loc.includes("télétravail");
  const countryMatch = preference.countries.some(
    (c) => country.includes(c.toLowerCase()) || loc.includes(c.toLowerCase()),
  );

  if (cityMatch || (remoteWanted && isRemote)) return 100;
  if (countryMatch) return 75;
  if (preference.cities.length === 0 && preference.countries.length === 0) return 60;
  return 25;
}

function scoreEducation(job: Job, profile: Profile): number {
  // Internship-level roles: alignment of focus area with the job domain.
  const jobText = `${job.title} ${job.description}`.toLowerCase();
  const focusHit = profile.focusAreas.some((f) =>
    jobText.includes(f.toLowerCase()),
  );
  let base = profile.education && (profile.education as unknown[]).length > 0 ? 70 : 60;
  if (focusHit) base += 25;
  if (job.internshipType) base += 5;
  return clamp(base);
}

function scoreLanguage(
  job: Job,
  profile: Profile,
  preference: Preference | null,
): number {
  const jobLang = (job.language ?? "").toLowerCase();
  const profileLangs = profile.languages.map((l) => l.toLowerCase());
  const prefLangs = (preference?.languages ?? []).map((l) => l.toLowerCase());

  if (!jobLang) return 100; // language not specified → not a blocker
  if (profileLangs.includes(jobLang) || prefLangs.includes(jobLang)) return 100;
  // French/English are widely interchangeable in the target market.
  if (["french", "english"].includes(jobLang)) return 70;
  return 40;
}

function buildReasons(args: {
  matchedSkills: string[];
  matchedTech: string[];
  locationScore: number;
  languageScore: number;
  job: Job;
  profile: Profile;
}): string[] {
  const reasons: string[] = [];
  for (const s of args.matchedSkills.slice(0, 5)) reasons.push(`${s} found`);
  for (const t of args.matchedTech.slice(0, 3)) {
    if (!args.matchedSkills.map((x) => x.toLowerCase()).includes(t.toLowerCase())) {
      reasons.push(`${t} experience`);
    }
  }
  if (args.locationScore >= 75) reasons.push("Preferred location matched");
  if (args.languageScore >= 100) reasons.push("Language requirement matched");
  const jobText = `${args.job.title} ${args.job.description}`.toLowerCase();
  const focus = args.profile.focusAreas.find((f) => jobText.includes(f.toLowerCase()));
  if (focus) reasons.push(`${focus} focus aligned`);
  return reasons.length ? reasons : ["Partial profile alignment"];
}

/** Optional: enrich a match with an AI-written explanation paragraph. */
export async function explainMatch(
  match: RawMatch,
  job: Job,
  profileTitle: string,
): Promise<string> {
  const ai = await complete({
    system:
      "You are a concise career assistant. In 2 sentences, explain why this candidate is a strong match for the internship. Be specific and positive.",
    user: `Candidate profile: ${profileTitle}.
Match score: ${match.score}%.
Matched skills: ${match.matchedSkills.join(", ") || "n/a"}.
Job: ${job.title} at ${job.company}.
Reasons: ${match.reasons.join("; ")}.`,
    temperature: 0.4,
    maxTokens: 200,
  });
  return ai ?? `Strong ${match.score}% match: ${match.reasons.slice(0, 3).join(", ")}.`;
}

function uniqueLower(arr: string[]): string[] {
  return Array.from(new Set(arr.map((x) => x.trim()).filter(Boolean)));
}

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}
