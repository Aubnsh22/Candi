export interface ProjectItem {
  name: string;
  description?: string;
  technologies?: string[];
}

export interface EducationItem {
  degree: string;
  institution?: string;
  year?: string;
}

export interface ExperienceItem {
  role: string;
  company?: string;
  period?: string;
  description?: string;
}

export interface CvAnalysisResult {
  title: string;
  summary: string;
  skills: string[];
  technologies: string[];
  programmingLanguages: string[];
  frameworks: string[];
  projects: ProjectItem[];
  education: EducationItem[];
  certifications: string[];
  languages: string[];
  experienceYears: number;
  experience: ExperienceItem[];
  focusAreas: string[];
}

export interface MatchBreakdown {
  score: number;
  skillsScore: number;
  technologyScore: number;
  locationScore: number;
  educationScore: number;
  languageScore: number;
  reasons: string[];
  explanation: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  details?: unknown;
}
