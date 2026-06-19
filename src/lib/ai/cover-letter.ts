/**
 * Cover letter generation. Produces a unique, one-page, professional letter
 * tailored to the job description and the selected CV profile.
 */
import { complete } from "./groq";
import type { Job, Profile, User } from "@prisma/client";
import type { ProjectItem } from "@/types";

const SYSTEM = `You are an expert career writer.
Write a personalized, professional cover letter for an internship application.
Rules:
- Maximum one page (≈ 280-350 words).
- Reference specific skills and at least one relevant project from the candidate profile.
- Connect them to the job requirements.
- Professional, confident, warm tone. No clichés, never generic.
- Output ONLY the letter body text (no markdown, no placeholders like [Name]).`;

interface Args {
  job: Job;
  profile: Profile;
  user: Pick<User, "name" | "email">;
  language?: string;
}

export async function generateCoverLetter({
  job,
  profile,
  user,
  language,
}: Args): Promise<string> {
  const projects = (profile.projects as unknown as ProjectItem[]) ?? [];
  const projectText = projects
    .slice(0, 3)
    .map(
      (p) =>
        `- ${p.name}${p.description ? `: ${p.description}` : ""}${
          p.technologies?.length ? ` (${p.technologies.join(", ")})` : ""
        }`,
    )
    .join("\n");

  const lang = language || job.language || "English";

  const ai = await complete({
    system: SYSTEM,
    user: `Write the cover letter in ${lang}.

CANDIDATE:
Name: ${user.name ?? "the candidate"}
Profile: ${profile.title}
Summary: ${profile.summary}
Top skills: ${[...profile.skills, ...profile.technologies].slice(0, 12).join(", ")}
Projects:
${projectText || "- (general academic projects)"}

JOB:
Position: ${job.title}
Company: ${job.company}
Location: ${job.location ?? "N/A"}
Description: ${job.description.slice(0, 2500)}`,
    temperature: 0.6,
    maxTokens: 700,
  });

  if (ai) return ai;
  return fallbackLetter({ job, profile, user, language: lang });
}

function fallbackLetter({ job, profile, user }: Args): string {
  const name = user.name ?? "Candidate";
  const skills = [...profile.skills, ...profile.technologies]
    .slice(0, 6)
    .join(", ");
  const projects = (profile.projects as unknown as ProjectItem[]) ?? [];
  const project = projects[0]?.name;

  return `Dear ${job.company} Hiring Team,

I am writing to express my strong interest in the ${job.title} position at ${job.company}. As a candidate focused on ${profile.title}, I was excited to find an opportunity that aligns so closely with my background.

My experience spans ${skills || "a range of relevant technologies"}, and I have applied these skills in hands-on work${
    project ? ` such as my project "${project}"` : ""
  }. I am confident that this foundation, combined with my motivation to learn, would allow me to contribute meaningfully to your team from day one.

${profile.summary}

I would welcome the opportunity to discuss how my skills match the needs of ${job.company}. Thank you for considering my application.

Sincerely,
${name}`;
}
