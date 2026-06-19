/**
 * Domain constants for Candi.
 * These mirror the product specification (cities, countries, internship types, etc.)
 */

export const APP_NAME = "Candi";
export const APP_DESCRIPTION =
  "AI-powered internship application platform for students.";

export const MAX_DAILY_APPLICATIONS = 15;
export const DEFAULT_DAILY_APPLICATIONS = 15;
export const DEFAULT_MIN_MATCH_SCORE = 85;
export const MIN_MATCH_FLOOR = 85;

export const CITIES = [
  "Fes",
  "Rabat",
  "Casablanca",
  "Tangier",
  "Marrakech",
  "Agadir",
  "Remote",
] as const;

export const COUNTRIES = ["Morocco", "France", "Belgium", "Canada"] as const;

export const INTERNSHIP_TYPES = [
  "PFE",
  "PFA",
  "Internship",
  "Graduate Internship",
] as const;

export const LANGUAGES = ["French", "English"] as const;

export const JOB_SOURCES = [
  "LinkedIn",
  "Indeed",
  "Rekrute",
  "Emploi.ma",
  "Company Career Page",
] as const;

export type City = (typeof CITIES)[number];
export type Country = (typeof COUNTRIES)[number];
export type InternshipType = (typeof INTERNSHIP_TYPES)[number];
export type AppLanguage = (typeof LANGUAGES)[number];
export type JobSource = (typeof JOB_SOURCES)[number];

/** Matching engine weights (must sum to 100). */
export const MATCH_WEIGHTS = {
  skills: 40,
  technology: 25,
  location: 15,
  education: 10,
  language: 10,
} as const;

export const DASHBOARD_NAV = [
  { href: "/dashboard", label: "Dashboard", icon: "LayoutDashboard" },
  { href: "/cvs", label: "CVs", icon: "FileText" },
  { href: "/profiles", label: "Profiles", icon: "UserCircle" },
  { href: "/jobs", label: "Jobs", icon: "Briefcase" },
  { href: "/applications", label: "Applications", icon: "Send" },
  { href: "/manual-applications", label: "Manual Applications", icon: "ClipboardList" },
  { href: "/reports", label: "Reports", icon: "BarChart3" },
  { href: "/settings", label: "Settings", icon: "Settings" },
] as const;
