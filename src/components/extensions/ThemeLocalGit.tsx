import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { GitCommit } from "lucide-react";
import { Btn, Field, Modal } from "@zoer/plugin-ui/controls";
import { getApiBase } from "../../lib/api/_http";
import { isSavedButNotLinked, isStaleThemeReview, repositoryNameProblem, themeLimitProblem, themeRepositoryClient, type ThemeRepositoryCreated, type ThemeRepositoryReview } from "../../lib/api/theme-repository-client";
import ChatInstructions from "./ChatInstructions";
import { developmentChatPrompt, developmentHref, reposHref, themeGitChatPrompt } from "./developmentHandoff";

const size = (bytes: number) => bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MiB` : `${(bytes / 1024).toFixed(1)} KiB`;
const message = (error: unknown) => error instanceof Error ? error.message : String(error);

/**
 * Start local Git for an installed local theme: review its files, then (on confirmation) copy them
 * into a new Repos repository with one initial commit and a development link. No remote, no push
 * and no site change. Site Editor changes stay in the database and are captured separately.
 */
export default function ThemeLocalGit({ site, slug, themeName, onClose, onOpenDevelopment }: { site: { id: string; name: string }; slug: string; themeName: string; onClose: () => void; /** Opens Development on the new link. */ onOpenDevelopment?: (created: ThemeRepositoryCreated) => void }) {
  const client = useQueryClient();
  const [review, setReview] = useState<ThemeRepositoryReview | null>(null);
  const [name, setName] = useState(""), [busy, setBusy] = useState<"review" | "create" | null>("review");
  const [error, setError] = useState(""), [stale, setStale] = useState(false), [changed, setChanged] = useState(false);
  // The commit was saved but linking failed: the repository exists, so creating again is never offered.
  const [saved, setSaved] = useState(false), [limit, setLimit] = useState<string | null>(null);
  const [created, setCreated] = useState<ThemeRepositoryCreated | null>(null);
  async function load(previous?: ThemeRepositoryReview | null) {
    setBusy("review"); setError(""); setStale(false); setChanged(false); setLimit(null);
    try {
      const next = await themeRepositoryClient.review(site.id, slug);
      setReview(next); setName(current => current || next.repositoryName);
      if (previous && previous.fingerprint !== next.fingerprint) setChanged(true);
    } catch (caught) { setLimit(themeLimitProblem(caught)); setError(message(caught)); }
    finally { setBusy(null); }
  }
  useEffect(() => { void load(); }, [site.id, slug]);
  async function create() {
    if (!review) return;
    setBusy("create"); setError(""); setStale(false); setLimit(null);
    try {
      const result = await themeRepositoryClient.create(site.id, { slug, repositoryName: name, fingerprint: review.fingerprint });
      setCreated(result);
      await Promise.all([client.invalidateQueries({ queryKey: [getApiBase(), "site-repository-development"] }), client.invalidateQueries({ queryKey: [getApiBase(), "development-repositories"] })]);
    } catch (caught) {
      if (isSavedButNotLinked(caught)) { setSaved(true); await client.invalidateQueries({ queryKey: [getApiBase(), "development-repositories"] }); }
      else if (isStaleThemeReview(caught)) setStale(true);
      setLimit(themeLimitProblem(caught)); setError(message(caught));
    }
    finally { setBusy(null); }
  }
  const problem = repositoryNameProblem(name);
  const footer = created
    ? <><Btn onClick={onClose}>Close</Btn>{onOpenDevelopment && <Btn variant="primary" onClick={() => onOpenDevelopment(created)}>Open development</Btn>}</>
    : limit && !review ? <Btn variant="primary" onClick={onClose}>Close</Btn>
    : saved ? <><a className="inline-flex min-h-11 items-center px-2 text-sm text-accent underline sm:min-h-0" href="/#/repos">Open Repos</a><Btn variant="primary" onClick={onClose}>Close</Btn></>
    : <><Btn disabled={busy === "create"} onClick={onClose}>Cancel</Btn>{stale ? <Btn variant="primary" loading={busy === "review"} onClick={() => void load(review)}>Review again</Btn>
      : <Btn variant="primary" disabled={!review || !!problem || !!busy} loading={busy === "create"} onClick={() => void create()}>Create repository and initial commit</Btn>}</>;
  return <Modal mobileSheet title={`Start local Git · ${themeName}`} onClose={() => { if (busy !== "create") onClose(); }} footer={footer} focusKey={created ? "created" : stale ? "stale" : "review"}>
    <div className="min-w-0 space-y-3 text-sm">
      {!created && busy === "review" && <p role="status" className="text-text-secondary">Reading wp-content/themes/{slug} on {site.name}…</p>}
      {!created && review && <>
        <div className="rounded-lg border border-border-default p-3"><p className="font-medium text-text-heading">{review.name}{review.version ? ` ${review.version}` : ""}</p><p className="break-all text-text-secondary">wp-content/{review.folder} on {site.name} · {review.files} file{review.files === 1 ? "" : "s"} · {size(review.bytes)}</p></div>
        <Field label="Repository name" value={name} disabled={busy === "create" || saved} onChange={value => { setName(value); setError(""); }} />
        {problem && name !== "" && <p role="alert" className="text-xs text-status-error">{problem}</p>}
        <ul className="list-disc space-y-1 pl-5 text-text-secondary">
          <li>Copies this theme's files into a new local repository in Repos and saves them as one initial commit.</li>
          <li>No remote is added and nothing is pushed. The site and its theme files are not changed.</li>
          <li>Links the repository folder to wp-content/themes/{slug} on {site.name}, so Development can review updates from it.</li>
          <li>Site Editor changes (templates, parts and styles saved in the database) are not theme files. Capture them separately under Development → Site Editor changes.</li>
        </ul>
        {changed && <p role="status" className="text-status-warning">The theme changed since the first review; these are its current files.</p>}
        <ChatInstructions label="Or start it from chat" text={themeGitChatPrompt({ siteId: site.id, siteName: site.name, slug, themeName: review.name || themeName, repositoryName: name.trim() || review.repositoryName })} />
      </>}
      {stale && <p role="alert" className="text-status-warning">This review expired or the theme's files changed, so nothing was created. Review again to copy the current files.</p>}
      {error && !stale && <div role="alert" className="space-y-1 text-status-error"><p className="break-words">{error}</p>{saved && <p className="text-text-secondary">The repository and its initial commit were saved in Repos; only linking the theme folder failed. Don't create it again: find {name.trim() || "the repository"} in Repos, then choose it in this theme's Development and link it to wp-content/themes/{slug} on {site.name}.</p>}{limit && <p className="text-text-secondary">{limit}</p>}{review && busy === null && !created && !saved && !limit && <p className="text-xs text-text-secondary">If Repos already lists {name.trim() || "the repository"}, open it there instead of creating it again.</p>}</div>}
      {error && !review && !limit && <Btn size="sm" onClick={() => void load()}>Try again</Btn>}
      {created && <>
        <p role="status" className="flex items-start gap-1.5 text-status-success"><GitCommit className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />Created {created.name} with initial commit {created.commit.slice(0, 12)}.</p>
        <p className="break-all text-text-secondary">Repository folder {created.folder} → wp-content/themes/{created.slug} on {site.name}. No remote; the site is unchanged.</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <a className="inline-flex min-h-11 items-center text-accent underline sm:min-h-0" href={reposHref(created.repositoryId, "files")}>Repository files</a>
          <a className="inline-flex min-h-11 items-center text-accent underline sm:min-h-0" href={reposHref(created.repositoryId, "log")}>Git history</a>
          <a className="inline-flex min-h-11 items-center text-accent underline sm:min-h-0" href={developmentHref({ siteId: created.siteId, repoId: created.repositoryId, linkId: created.linkId })}>Development for this theme</a>
        </div>
        <p className="text-text-secondary">Edit the files in Repos or a development computer, then commit locally from Repos → <a className="text-accent underline" href={reposHref(created.repositoryId, "status")}>Commit</a>. Commits stay on this computer. Adding a remote and pushing is a separate choice you can make later in Repos.</p>
        <ChatInstructions text={developmentChatPrompt({ repoName: created.name, repoId: created.repositoryId, siteName: site.name, siteId: created.siteId, kind: "theme", slug: created.slug, sourceFolder: created.folder, installFolder: created.folder, linkId: created.linkId, linkCount: 1 })} />
      </>}
    </div>
  </Modal>;
}
