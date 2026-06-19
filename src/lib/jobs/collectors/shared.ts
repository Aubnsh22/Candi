export function liveScrapingEnabled(): boolean {
  return process.env.ENABLE_LIVE_SCRAPING === "true";
}

export function stableHash(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h).toString(36);
}
