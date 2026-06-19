/**
 * Seed script for Candi.
 * Creates a demo user with preferences and a few sample jobs so the
 * dashboard is populated on first run.
 *
 * Run with: npm run db:seed
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = "demo@candi.app";
  const passwordHash = await bcrypt.hash("Candi1234!", 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: "Demo Student",
      passwordHash,
      preference: {
        create: {
          cities: ["Fes", "Rabat", "Casablanca", "Remote"],
          countries: ["Morocco", "France"],
          internshipTypes: ["PFE", "Internship"],
          languages: ["French", "English"],
          minMatchScore: 85,
          maxDailyApplications: 15,
          autoApply: true,
          keywords: ["AI", "Machine Learning", "Python", "Data Science"],
        },
      },
    },
  });

  console.log(`Seeded user: ${user.email} (password: Candi1234!)`);

  const sampleJobs = [
    {
      externalId: "seed-1",
      source: "Rekrute",
      company: "InnovX",
      title: "Stage PFE - Machine Learning Engineer",
      description:
        "We are looking for a final-year student passionate about Machine Learning and Python. You will work on AI models, data pipelines and deployment. Required: Python, TensorFlow, scikit-learn, SQL.",
      skills: ["Python", "Machine Learning", "TensorFlow", "SQL"],
      location: "Casablanca",
      country: "Morocco",
      recruiterEmail: "careers@innovx.example",
      applicationUrl: "https://example.com/jobs/ml-pfe",
      internshipType: "PFE",
      language: "French",
    },
    {
      externalId: "seed-2",
      source: "LinkedIn",
      company: "DataMaroc",
      title: "Data Science Internship",
      description:
        "Internship focused on data analysis, dashboards and predictive modeling. Skills: Python, Pandas, Power BI, statistics.",
      skills: ["Python", "Pandas", "Power BI", "Statistics"],
      location: "Rabat",
      country: "Morocco",
      recruiterEmail: null,
      applicationUrl: "https://example.com/jobs/data-intern",
      internshipType: "Internship",
      language: "English",
    },
    {
      externalId: "seed-3",
      source: "Emploi.ma",
      company: "WebForge",
      title: "Full Stack Developer Intern (Next.js)",
      description:
        "Build modern web apps with Next.js, TypeScript, Node.js and PostgreSQL. Great opportunity for a full stack student.",
      skills: ["Next.js", "TypeScript", "Node.js", "PostgreSQL"],
      location: "Remote",
      country: "Morocco",
      recruiterEmail: "hr@webforge.example",
      applicationUrl: "https://example.com/jobs/fullstack",
      internshipType: "Internship",
      language: "English",
    },
  ];

  for (const job of sampleJobs) {
    const contentHash = `${job.company}|${job.title}|${job.location}`.toLowerCase();
    await prisma.job.upsert({
      where: { source_externalId: { source: job.source, externalId: job.externalId } },
      update: {},
      create: {
        ...job,
        contentHash,
        publishedAt: new Date(),
        status: "NEW",
      },
    });
  }

  console.log(`Seeded ${sampleJobs.length} sample jobs.`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
