import { extensionDisplayName } from "./wordpressNames";
import type { WordPressManagedSite, WordPressInstalledExtension } from "../../lib/api";
import type { RepositoryInventoryEntry } from "../../lib/api/stack-client";
import type { LibraryEntry } from "../../lib/extension-library/library";
import { presetFor } from "../../lib/extension-library/presets";
import { gitKey } from "../../lib/wordpress-stack/stack";
import { linksOf, linkKind, type ExtensionKind, type SiteRepositorySource } from "./repositoryPluginSelection";

export type Repo = Pick<RepositoryInventoryEntry, "id" | "name" | "gitUrl">;
export type Site = Pick<WordPressManagedSite, "id" | "name" | "status" | "provider">;
export type Detected = { repoId: string; kind: ExtensionKind; name: string; folder: string; slug: string };
export type Installed = Pick<WordPressInstalledExtension, "kind" | "slug" | "name" | "version" | "status"> & { siteId: string };
export type Target = { site: Site; linkId?: string; installed?: Installed };
export type Project = {
  key: string; name: string; kind: ExtensionKind; slug: string; folder?: string;
  repo?: Repo; saved?: LibraryEntry; targets: Target[]; linked: boolean; installedOnly?: boolean;
};
export type Source = "all" | "linked" | "library" | "local" | "unlinked" | "installed";
export const isLocalSite = (site: Site) => site.provider === "ddev" || site.provider === "kubernetes";
// Only a hint about what to inspect. A project requires WordPress headers in the repository.
export const discoveryCandidate = (name: string) => /(?:^|[\s/_.-])(?:theme|wp-plugin|wordpress-plugin)s?$/i.test(name);
const projectKey = (id: string, kind: ExtensionKind, folder: string, slug: string) => JSON.stringify([id, kind, folder, slug]);

/** Only join through a visible repository, never by slug alone. Keep inaccessible targets anonymous. */
export function workspaceProjects(repositories: Repo[], sites: Site[], sources: SiteRepositorySource[],
  saved: LibraryEntry[], detected: Detected[] = [], installed: Installed[] = []) {
  const repos = new Map(repositories.map(repo => [repo.id, repo]));
  const local = new Map(sites.filter(isLocalSite).map(site => [site.id, site]));
  const projects = new Map<string, Project>();
  const byTarget = new Map<string, Target>();
  const targetKey = (siteId: string, kind: ExtensionKind, slug: string) => JSON.stringify([siteId, kind, slug]);
  function add(repo: Repo, kind: ExtensionKind, folder: string, slug: string, name: string): Project {
    const key = projectKey(repo.id, kind, folder, slug);
    const previous = projects.get(key);
    if (previous) return previous;
    const project: Project = { key, repo, name, kind, folder, slug, targets: [], linked: false };
    projects.set(key, project);
    return project;
  }
  for (const source of sources) {
    const repo = repos.get(source.id);
    if (!repo) continue;
    for (const link of linksOf(source)) {
      if (link.repoId !== repo.id) continue;
      const kind = linkKind(link);
      const project = add(repo, kind, link.folder, link.slug, extensionDisplayName(repo.name.toLowerCase() === link.slug ? repo.name : null, link.slug));
      project.linked = true;
      const site = local.get(link.siteId);
      if (!site || project.targets.some(t => t.site.id === site.id)) continue;
      const target = { site, linkId: link.id };
      project.targets.push(target);
      byTarget.set(targetKey(site.id, kind, link.slug), target);
    }
  }
  for (const item of detected) {
    const repo = repos.get(item.repoId);
    if (repo) add(repo, item.kind, item.folder, item.slug, item.name);
  }
  const savedKey = (entry: LibraryEntry) => projectKey(gitKey(entry.repositoryUrl) ?? "", entry.kind, entry.path, entry.slug);
  const references = new Map<string, number>();
  for (const entry of saved) references.set(savedKey(entry), (references.get(savedKey(entry)) ?? 0) + 1);
  for (const entry of saved) {
    const remote = gitKey(entry.repositoryUrl);
    const matches = remote ? repositories.filter(repo => gitKey(repo.gitUrl) === remote) : [];
    const repo = matches.length === 1 ? matches[0] : undefined;
    const folder = presetFor(entry)?.installFolder ?? entry.path;
    const existing = repo && projects.get(projectKey(repo.id, entry.kind, folder, entry.slug));
    // Multiple saved refs of the same source remain separate choices.
    if (existing && references.get(savedKey(entry)) === 1) {
      existing.saved = entry;
      existing.name = entry.name;
    } else {
      const key = JSON.stringify(["library", entry.repositoryUrl, entry.ref, entry.path, entry.kind, entry.slug]);
      projects.set(key, { key, name: entry.name, kind: entry.kind, slug: entry.slug, repo, folder, saved: entry, targets: [], linked: false });
    }
  }
  for (const item of installed) {
    const site = local.get(item.siteId);
    if (!site || site.status !== "running") continue;
    const key = targetKey(site.id, item.kind, item.slug);
    const target = byTarget.get(key);
    if (target) { target.installed = item; continue; }
    // Installation alone is not evidence of authorship or a common codebase.
    projects.set(key, { key, name: extensionDisplayName(item.name, item.slug), kind: item.kind, slug: item.slug,
      installedOnly: true, linked: false, targets: [{ site, installed: item }] });
  }
  return [...projects.values()].sort((a,b) => a.name.localeCompare(b.name) || a.key.localeCompare(b.key));
}

export function filterProjects(rows: Project[], source: Source, search: string) {
  const words = search.toLowerCase().trim().split(/\s+/);
  return rows.filter(row => {
    if (source === "installed") {
      if (!row.targets.some(t => t.installed)) return false;
    } else if (row.installedOnly) return false;
    if (source === "linked" && !row.linked) return false;
    if (source === "library" && !row.saved) return false;
    if (source === "local" && (!row.repo || row.repo.gitUrl)) return false;
    if (source === "unlinked" && row.linked) return false;
    const text = [row.name, row.kind, row.slug, row.folder, row.repo?.name, row.saved?.path, row.saved?.repositoryUrl,
      row.saved?.ref, ...row.targets.flatMap(t => [t.site.name, t.installed?.name])].join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  });
}

/** Bound concurrent work on the Git helper or a local WordPress computer. Retain successful reads. */
export async function readInPairs<T, R>(items: T[], read: (item: T) => Promise<R>, signal: AbortSignal) {
  const results: R[] = [];
  const failed: T[] = [];
  let next = 0;
  async function run() {
    while (!signal.aborted && next < items.length) {
      const item = items[next++]!;
      try { results.push(await read(item)); } catch { failed.push(item); }
    }
  }
  await Promise.all([run(), run()]);
  return { results, failed };
}
