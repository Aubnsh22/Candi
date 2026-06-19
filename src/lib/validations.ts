import { z } from "zod";
import {
  CITIES,
  COUNTRIES,
  INTERNSHIP_TYPES,
  LANGUAGES,
  MAX_DAILY_APPLICATIONS,
  MIN_MATCH_FLOOR,
} from "./constants";

export const registerSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters").max(80),
    email: z.string().email("Invalid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(100)
      .regex(/[A-Z]/, "Must contain an uppercase letter")
      .regex(/[a-z]/, "Must contain a lowercase letter")
      .regex(/[0-9]/, "Must contain a number"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const preferenceSchema = z.object({
  cities: z.array(z.enum(CITIES)).default([]),
  countries: z.array(z.enum(COUNTRIES)).default([]),
  internshipTypes: z.array(z.enum(INTERNSHIP_TYPES)).default([]),
  languages: z.array(z.enum(LANGUAGES)).default([]),
  minMatchScore: z
    .number()
    .int()
    .min(MIN_MATCH_FLOOR, `Minimum match score cannot be below ${MIN_MATCH_FLOOR}`)
    .max(100)
    .default(85),
  maxDailyApplications: z
    .number()
    .int()
    .min(1)
    .max(MAX_DAILY_APPLICATIONS, `Cannot exceed ${MAX_DAILY_APPLICATIONS} per day`)
    .default(15),
  autoApply: z.boolean().default(true),
  notificationsEnabled: z.boolean().default(true),
  keywords: z.array(z.string().min(1)).default([]),
});

export const cvLabelSchema = z.object({
  label: z.string().min(2, "Label is required").max(60),
});

export const cvValidateSchema = z.object({
  isValidated: z.boolean(),
});

export const profileUpdateSchema = z.object({
  title: z.string().min(2).max(120).optional(),
  summary: z.string().min(2).optional(),
  isValidated: z.boolean().optional(),
  focusAreas: z.array(z.string()).optional(),
  skills: z.array(z.string()).optional(),
});

export const manualStatusSchema = z.object({
  status: z.enum(["PENDING", "COMPLETED", "DISMISSED"]),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type PreferenceInput = z.infer<typeof preferenceSchema>;
