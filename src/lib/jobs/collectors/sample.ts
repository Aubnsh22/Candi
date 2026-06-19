/**
 * Sample / synthetic collector.
 * Generates realistic internship postings from the user's keywords and target
 * cities. This guarantees the full pipeline (matching → cover letter →
 * application) is demonstrable without live scraping, and serves as a
 * deterministic fixture for development and tests.
 *
 * Enabled by default unless ENABLE_SAMPLE_JOBS="false".
 */
import { JOB_SOURCES } from "@/lib/constants";
import type { Collector, CollectedJob, CollectorQuery } from "../types";

const COMPANIES = [
  "InnovX", "DataMaroc", "WebForge", "Atlas AI", "CasaTech",
  "MedTech Solutions", "OCP Digital", "Maroc Telecom Labs", "Capgemini",
  "Deloitte Digital", "Sopra Steria", "Inwi Innovation",
];

const ROLE_TEMPLATES: Record<string, { title: string; skills: string[]; desc: string }> = {
  AI: {
    title: "Stage PFE - AI / Machine Learning Engineer",
    skills: ["Python", "TensorFlow", "PyTorch", "Machine Learning", "Deep Learning"],
    desc: "Join our AI team to design, train and deploy machine learning models. You will work on computer vision and NLP problems using Python, TensorFlow and PyTorch.",
  },
  "Machine Learning": {
    title: "Machine Learning Internship",
    skills: ["Python", "scikit-learn", "Pandas", "Machine Learning", "SQL"],
    desc: "Build predictive models and data pipelines. Required: Python, scikit-learn, Pandas, strong statistics foundations.",
  },
  "Data Science": {
    title: "Data Science Intern",
    skills: ["Python", "Pandas", "Power BI", "SQL", "Statistics"],
    desc: "Analyze large datasets, build dashboards and deliver insights. Tools: Python, Pandas, Power BI and SQL.",
  },
  Python: {
    title: "Python Developer Internship",
    skills: ["Python", "FastAPI", "PostgreSQL", "Docker"],
    desc: "Develop backend services with Python and FastAPI. Experience with PostgreSQL and Docker is a plus.",
  },
  "Full Stack": {
    title: "Full Stack Developer Intern (Next.js)",
    skills: ["Next.js", "TypeScript", "Node.js", "PostgreSQL", "React"],
    desc: "Build modern web applications with Next.js, TypeScript, Node.js and PostgreSQL across the full stack.",
  },
  "Software Engineering": {
    title: "Software Engineering Internship",
    skills: ["Java", "Spring Boot", "REST", "SQL", "Git"],
    desc: "Contribute to scalable backend systems using Java and Spring Boot. Good understanding of algorithms and data structures required.",
  },
};

function pick<T>(arr: readonly T[], i: number): T {
  return arr[i % arr.length];
}

export class SampleCollector implements Collector {
  name = "Sample";

  isEnabled(): boolean {
    return process.env.ENABLE_SAMPLE_JOBS !== "false";
  }

  async collect(query: CollectorQuery): Promise<CollectedJob[]> {
    const keywords = query.keywords.length
      ? query.keywords
      : ["AI", "Data Science", "Full Stack"];
    const cities = query.cities.length ? query.cities : ["Casablanca", "Rabat", "Remote"];
    const types = query.internshipTypes.length ? query.internshipTypes : ["PFE", "Internship"];

    const jobs: CollectedJob[] = [];
    let idx = 0;

    for (const kw of keywords) {
      const template =
        ROLE_TEMPLATES[kw] ??
        ROLE_TEMPLATES[
          Object.keys(ROLE_TEMPLATES).find((k) =>
            kw.toLowerCase().includes(k.toLowerCase()),
          ) ?? "Software Engineering"
        ];

      // Produce 2 variants per keyword to simulate a realistic feed.
      for (let v = 0; v < 2; v++) {
        const company = pick(COMPANIES, idx + v * 3);
        const city = pick(cities, idx + v);
        const source = pick(JOB_SOURCES, idx + v);
        const hasEmail = (idx + v) % 2 === 0; // ~half have recruiter emails
        const slug = `${company}-${kw}-${v}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");

        jobs.push({
          externalId: `sample-${slug}`,
          source,
          company,
          title: template.title,
          description: `${template.desc} Location: ${city}.`,
          skills: template.skills,
          location: city,
          country: city.toLowerCase() === "remote" ? "Morocco" : "Morocco",
          recruiterEmail: hasEmail
            ? `careers@${company.toLowerCase().replace(/[^a-z0-9]+/g, "")}.example`
            : null,
          applicationUrl: `https://example.com/jobs/${slug}`,
          internshipType: pick(types, idx + v),
          language: (idx + v) % 2 === 0 ? "French" : "English",
          publishedAt: new Date(Date.now() - (idx % 24) * 3600_000),
        });
        idx++;
      }
    }
    return jobs;
  }
}
