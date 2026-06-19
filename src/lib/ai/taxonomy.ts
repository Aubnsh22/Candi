/**
 * Skill / technology taxonomy used by the deterministic fallback engine
 * (CV analysis and job matching) when Groq is unavailable, and to
 * normalize/augment AI output.
 */

export const PROGRAMMING_LANGUAGES = [
  "Python", "JavaScript", "TypeScript", "Java", "C++", "C#", "C",
  "Go", "Rust", "Ruby", "PHP", "Swift", "Kotlin", "Scala", "R",
  "MATLAB", "SQL", "Dart", "Bash", "Julia",
];

export const FRAMEWORKS = [
  "React", "Next.js", "Vue", "Angular", "Svelte", "Node.js", "Express",
  "Django", "Flask", "FastAPI", "Spring", "Spring Boot", "Laravel",
  "TensorFlow", "PyTorch", "Keras", "scikit-learn", "Pandas", "NumPy",
  "OpenCV", "Hugging Face", "LangChain", "Spark", "Hadoop",
  "React Native", "Flutter", "NestJS", "Tailwind",
];

export const TECHNOLOGIES = [
  "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Git", "GitHub",
  "GitLab", "PostgreSQL", "MySQL", "MongoDB", "Redis", "Elasticsearch",
  "Kafka", "RabbitMQ", "GraphQL", "REST", "Linux", "CI/CD", "Jenkins",
  "Terraform", "Power BI", "Tableau", "Airflow", "Snowflake", "Firebase",
  "Supabase", "Prisma",
];

export const DOMAIN_KEYWORDS: Record<string, string[]> = {
  "Artificial Intelligence": [
    "artificial intelligence", "ai", "deep learning", "neural network",
    "computer vision", "nlp", "natural language processing", "llm",
    "generative ai", "reinforcement learning",
  ],
  "Machine Learning": [
    "machine learning", "ml", "supervised learning", "unsupervised learning",
    "classification", "regression", "clustering", "model training",
    "feature engineering", "tensorflow", "pytorch", "scikit-learn",
  ],
  "Data Science": [
    "data science", "data analysis", "data analytics", "data visualization",
    "statistics", "pandas", "numpy", "power bi", "tableau", "big data",
    "etl", "data engineering",
  ],
  "Software Engineering": [
    "software engineering", "backend", "back-end", "api", "microservices",
    "object oriented", "design patterns", "algorithms", "data structures",
    "system design", "spring", "django",
  ],
  "Full Stack": [
    "full stack", "fullstack", "frontend", "front-end", "react", "next.js",
    "node.js", "express", "rest api", "web development", "tailwind",
  ],
  "DevOps": [
    "devops", "docker", "kubernetes", "ci/cd", "terraform", "jenkins",
    "infrastructure", "cloud", "aws", "azure", "gcp",
  ],
};

const ALL_TERMS = [
  ...PROGRAMMING_LANGUAGES,
  ...FRAMEWORKS,
  ...TECHNOLOGIES,
];

/** Extract recognized technical terms from free text (case-insensitive). */
export function extractTerms(text: string): {
  programmingLanguages: string[];
  frameworks: string[];
  technologies: string[];
  all: string[];
} {
  const lower = ` ${text.toLowerCase()} `;
  const match = (terms: string[]) =>
    terms.filter((t) => {
      const needle = t.toLowerCase();
      // word-ish boundary match
      return lower.includes(` ${needle} `) ||
        lower.includes(` ${needle},`) ||
        lower.includes(` ${needle}.`) ||
        lower.includes(`/${needle}`) ||
        lower.includes(`${needle}/`);
    });

  const programmingLanguages = match(PROGRAMMING_LANGUAGES);
  const frameworks = match(FRAMEWORKS);
  const technologies = match(TECHNOLOGIES);
  const all = Array.from(
    new Set([...programmingLanguages, ...frameworks, ...technologies]),
  );
  return { programmingLanguages, frameworks, technologies, all };
}

/** Determine focus/domain areas present in text, ranked by hit count. */
export function detectFocusAreas(text: string): string[] {
  const lower = text.toLowerCase();
  const scored: { domain: string; hits: number }[] = [];
  for (const [domain, keywords] of Object.entries(DOMAIN_KEYWORDS)) {
    const hits = keywords.reduce(
      (acc, kw) => acc + (lower.includes(kw) ? 1 : 0),
      0,
    );
    if (hits > 0) scored.push({ domain, hits });
  }
  return scored
    .sort((a, b) => b.hits - a.hits)
    .map((s) => s.domain);
}

export function uniqueMerge(...arrays: string[][]): string[] {
  const seen = new Map<string, string>();
  for (const arr of arrays) {
    for (const item of arr) {
      const key = item.trim().toLowerCase();
      if (key && !seen.has(key)) seen.set(key, item.trim());
    }
  }
  return Array.from(seen.values());
}
