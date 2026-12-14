import { ApiError, apiErrorFields, json } from "./_http";

/**
 * Start local Git for an installed theme (Zoer `workspace:wordpress` routes, no new permission):
 * review reads the local site's wp-content/themes/{slug}; create copies those files into a new
 * Zoer repository with one initial commit and links the theme folder. Neither adds a remote nor
 * changes the site.
 */
export interface ThemeRepositoryReview { slug: string; folder: string; name: string; version: string; files: number; bytes: number; fingerprint: string; repositoryName: string }
export interface ThemeRepositoryCreated { repositoryId: string; name: string; commit: string; folder: string; slug: string; siteId: string; linkId: string }

const path = (siteId: string) => `/wordpress-manager/sites/${encodeURIComponent(siteId)}/theme-repository`;
const text = (value: unknown) => typeof value === "string" && value.length > 0;
const count = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0;

/** A review answers the theme that was asked for, with the fields the confirmation needs. */
export function checkThemeReview(slug: string, value: unknown): ThemeRepositoryReview {
  const review = value as Partial<ThemeRepositoryReview> | null;
  if (!review || review.slug !== slug || !text(review.folder) || !text(review.fingerprint) || !count(review.files) || !count(review.bytes) || typeof review.repositoryName !== "string")
    throw new Error("Zoer returned an unexpected theme review. Update Zoer, then review again.");
  return { slug, folder: review.folder!, name: typeof review.name === "string" && review.name ? review.name : slug, version: typeof review.version === "string" ? review.version : "", files: review.files!, bytes: review.bytes!, fingerprint: review.fingerprint!, repositoryName: review.repositoryName };
}

/** The new repository belongs to the reviewed site and theme, and has a commit and a development link. */
export function checkThemeCreation(siteId: string, slug: string, value: unknown): ThemeRepositoryCreated {
  const created = value as Partial<ThemeRepositoryCreated> | null;
  if (!created || !text(created.repositoryId) || !text(created.commit) || !text(created.linkId) || !text(created.folder))
    throw new Error("Zoer did not confirm the repository, commit and development link. Check Repos before trying again.");
  if (created.siteId !== siteId || created.slug !== slug)
    throw new Error(`Zoer linked ${created.slug ?? "another theme"} on ${created.siteId ?? "another site"} instead of ${slug}. Check Repos and the Development page before continuing.`);
  return created as ThemeRepositoryCreated;
}

/** Repository names: 1–100 characters, no path separators or control characters. */
export function repositoryNameProblem(name: string): string | null {
  const value = name.trim();
  if (!value) return "Enter a repository name.";
  if (value.length > 100) return "Use at most 100 characters.";
  if (/[\\/\u0000-\u001f\u007f]/.test(value) || value === "." || value === "..") return "Leave out slashes and control characters.";
  return null;
}

const messageOf = (error: unknown) => error instanceof Error ? error.message.trim() : "";

/**
 * The host saved the local commit but could not link the theme folder ("The local commit … was saved
 * in Repos … Linking failed"). The repository exists: never call this stale or offer to create it again.
 */
export function isSavedButNotLinked(error: unknown): boolean {
  return /was saved in Repos|local commit\b[\s\S]*\bsaved\b/i.test(messageOf(error));
}

/** The host's exact messages for an expired review and for theme files that changed after it. */
const STALE_THEME_REVIEW_MESSAGES = new Set([
  "Review this theme again before creating its repository.",
  "The theme changed. Review its current files again.",
]);

/**
 * The theme changed after its review (the host refuses the old fingerprint or an expired review):
 * review again before creating. The host answers 409 for every creation error, so a 409 alone is
 * not enough: only a stale code or message, or a bare generic "Conflict", counts.
 */
export function isStaleThemeReview(error: unknown): boolean {
  if (isSavedButNotLinked(error)) return false;
  const { code } = apiErrorFields(error);
  if (code && /stale|fingerprint|expired/i.test(code)) return true;
  const text = messageOf(error);
  if (STALE_THEME_REVIEW_MESSAGES.has(text)) return true;
  if (error instanceof ApiError && error.status === 412) return true;
  if (/^(409\s*)?conflict\.?$/i.test(text) || (error instanceof ApiError && error.status === 409 && !text)) return true;
  return /fingerprint|changed since|has changed|expired|stale|review again/i.test(text);
}

/** Review or creation refused because the theme is too large or has file names Zoer does not copy. */
export function themeLimitProblem(error: unknown): string | null {
  if (!/exceeds development limits|unsupported plugin path|unsupported theme path/i.test(messageOf(error))) return null;
  return "Start local Git copies a theme only up to 8 MiB and 1,000 files, and only files whose names Zoer accepts (no hidden files or unusual characters in file and folder names). This theme is outside those limits, so nothing was copied and the site is unchanged. Large stock themes often are: use Development to link a repository that already has this theme's source, or start from a starter theme.";
}

export const themeRepositoryClient = {
  review: async (siteId: string, slug: string) => checkThemeReview(slug, await json<unknown>(`${path(siteId)}/review`, { method: "POST", body: JSON.stringify({ slug }) })),
  create: async (siteId: string, input: { slug: string; repositoryName: string; fingerprint: string }) =>
    checkThemeCreation(siteId, input.slug, await json<unknown>(`${path(siteId)}/create`, { method: "POST", body: JSON.stringify({ slug: input.slug, repositoryName: input.repositoryName.trim(), fingerprint: input.fingerprint }) })),
};
