/**
 * Best-CV selection: given a user's profiles (one per CV) and a job,
 * select the CV whose profile produces the highest match score.
 */
import { scoreMatch, type RawMatch } from "./matching";
import type { Job, Preference, Profile } from "@prisma/client";

export interface CvSelection {
  profile: Profile;
  match: RawMatch;
}

export function selectBestCv(
  profiles: Profile[],
  job: Job,
  preference: Preference | null,
): CvSelection | null {
  if (profiles.length === 0) return null;

  let best: CvSelection | null = null;
  for (const profile of profiles) {
    const match = scoreMatch({ job, profile, preference });
    if (!best || match.score > best.match.score) {
      best = { profile, match };
    }
  }
  return best;
}
