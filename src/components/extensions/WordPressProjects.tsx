import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Btn, Modal, Select, controlClass, selectClass, useDialogs } from "@zoer/plugin-ui/controls";
import { getApiBase, isDemoMode, PluginPage } from "@zoer/plugin-ui/workspace";
import { Layout, Library, Package, RefreshCw } from "lucide-react";
import { useMediaQuery } from "../../lib/useMediaQuery";
import { api } from "../../lib/api";
import { json } from "../../lib/api/_http";
import { stackClient } from "../../lib/api/stack-client";
import { LIBRARY_KIND, libraryEntries, type LibraryEntry } from "../../lib/extension-library/library";
import { presetFor } from "../../lib/extension-library/presets";
import { useCatalogKind } from "../../lib/queries/plugin-engine";
import { wordpressQueries } from "../../lib/queries/wordpress";
import { developmentHref, reposHref, type DevelopmentHandoff } from "./developmentHandoff";
import { canDevelopInstalledExtension, type ExtensionKind, type RepositoryPluginLink } from "./repositoryPluginSelection";
import { discoveryCandidate, filterProjects, isLocalSite, readInPairs, workspaceProjects, type Detected, type Project, type Source } from "./workspaceExtensions";
import { unavailableLink, unlinkUnavailable } from "./unavailableDevelopmentLink";
import FilterChips from "./FilterChips";
import LibraryUseOnSite from "./LibraryUseOnSite";

const linkClass = "inline-flex min-h-11 max-w-full items-center [overflow-wrap:anywhere] text-sm text-accent hover:underline sm:min-h-6";
const kinds = ["theme", "plugin"] as const;

function ProjectRow({ row, onUse, installed, onUnlink, busy }: {
  row: Project; onUse: (entry: LibraryEntry) => void; installed: boolean;
  onUnlink?: () => void; busy: boolean;
}) {
  const Icon = row.kind === "theme" ? Layout : Package;
  const { repo, saved } = row;
  return <li className="grid min-w-0 items-start gap-x-5 gap-y-1 py-3 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)]">
    <div className="flex min-w-0 items-start gap-3">
      <span className="rounded-lg bg-surface-hover p-2 text-text-secondary"><Icon aria-hidden="true" className="h-4 w-4" /></span>
      <div className="min-w-0">
        <h3 className="break-words text-sm font-medium text-text-heading">{row.name}</h3>
        <div className="mt-0.5 break-all text-xs text-text-muted">{row.kind === "theme" ? "Theme" : "Plugin"} · {row.slug}</div>
        {saved && <p className="mt-1 break-words text-xs text-text-secondary">Saved in library · {saved.ref}</p>}
      </div>
    </div>
    <div className="min-w-0 [overflow-wrap:anywhere] pl-11 text-sm md:pl-0">
      {repo ? <div className="flex flex-wrap items-center gap-x-3 text-xs text-text-muted">
        <a className={linkClass} href={reposHref(repo.id,"files")}>{repo.name}</a>
        <a className="inline-flex min-h-11 items-center text-accent hover:underline sm:min-h-6" href={reposHref(repo.id,"log")}>History</a>
        {!repo.gitUrl && <span>Local Git</span>}
      </div> : saved ? <a className={linkClass} href={saved.repositoryUrl} target="_blank" rel="noreferrer">{saved.repositoryUrl.replace("https://github.com/", "")}</a> : <span className="text-text-muted">No development link</span>}
      {row.folder && <p className="break-all text-xs text-text-secondary">{row.folder === "." ? "Repository root" : row.folder}</p>}
      {saved && row.folder !== saved.path && <p className="mt-1 break-all text-xs text-text-muted">Source · {saved.path}</p>}
    </div>
    <div className="min-w-0 space-y-1 break-words pl-11 text-sm md:pl-0">
      {row.targets.filter(target => !installed || target.installed).map(({ site, linkId, installed: extension }) => {
        const params = new URLSearchParams({ site: site.id, tab: row.kind + "s" });
        if (extension && canDevelopInstalledExtension(site.provider, row.kind, extension.status, row.slug)) params.set(row.kind, row.slug);
        const href = repo && linkId ? developmentHref({ siteId: site.id, repoId: repo.id, linkId })
          : "/#/plugins/wordpress-manager?" + params;
        return <div key={site.id}>
          <a className={linkClass} href={href}>{site.name}</a>
          <p className="text-xs text-text-muted">{extension ? [extension.version, extension.status].filter(Boolean).join(" · ") : "Linked · " + site.status}</p>
        </div>;
      })}
      {onUnlink ? <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-text-muted">Site unavailable</span>
        <Btn size="sm" disabled={busy} onClick={onUnlink}>Unlink</Btn>
      </div> : !row.targets.length && <p className="py-1 text-text-muted">{row.linked ? "Site unavailable" : "No linked site"}</p>}
      {saved && <Btn size="sm" onClick={() => onUse(saved)}>Use on site</Btn>}
    </div>
  </li>;
}

interface Props {
  onBack: () => void;
  onLibrary: () => void;
  onUse: (handoff: DevelopmentHandoff) => void;
}
export default function WordPressProjects({ onBack, onLibrary, onUse }: Props) {
  const [kind, setKind] = useState<"all" | ExtensionKind>("all");
  const [source, setSource] = useState<Source>("all");
  const [search, setSearch] = useState("");
  const [using, setUsing] = useState<LibraryEntry | null>(null);
  const client = useQueryClient(), dialogs = useDialogs();
  const [unlinking, setUnlinking] = useState(false);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null);
  const demo = isDemoMode();
  const narrow = useMediaQuery("(max-width: 480px)");
  const [additional, setAdditional] = useState<string[]>([]);
  const [picker, setPicker] = useState<string[] | null>(null);
  const catalog = useCatalogKind(LIBRARY_KIND);
  const saved = useMemo(() => {
    try { return libraryEntries(catalog.data ?? []); } catch { return null; }
  }, [catalog.data]);
  const sitesQuery = useQuery(wordpressQueries.sites());
  const sites = (sitesQuery.data ?? []).filter(isLocalSite);
  const running = sites.filter(site => site.status === "running");
  const repositories = useQuery({ queryKey: [getApiBase(), "development-repositories"], queryFn: stackClient.repositories, enabled: !demo, retry: false });
  const repos = repositories.data?.repositories ?? [];
  // This inventory contains every repository's complete links array. A single local site, even
  // when stopped, can supply it. Do not issue one request per site or filter by the active site.
  const anchor = sites[0]?.id;
  const links = useQuery({ queryKey: [getApiBase(), "site-repository-development", anchor],
    queryFn: () => stackClient.siteRepositories(anchor!), enabled: !!anchor && !demo, retry: false });
  const sources = links.data?.repositories ?? [];
  const byRepo = new Map(sources.map(source => [source.id, source]));
  const base = workspaceProjects(repos, sites, sources, saved ?? []);
  const known = new Set(base.map(item => item.repo?.id));
  const other = repos.filter(repo => !known.has(repo.id));
  const candidates = other.filter(repo => discoveryCandidate(repo.name) || additional.includes(repo.id));
  const loading = catalog.isPending || sitesQuery.isPending || (!demo && (repositories.isPending || (!!anchor && links.isPending)));
  const inspections = useQuery({
    queryKey: [getApiBase(), "workspace-extension-inspection", candidates.map(r => r.id).sort()],
    enabled: !demo && !loading && candidates.length > 0, retry: false, staleTime: 10 * 60_000,
    queryFn: ({ signal }) => readInPairs(candidates, async repo => {
      const { name, kind, slug, folder } = await json<Omit<Detected, "repoId">>("/wordpress-manager/repositories/" + encodeURIComponent(repo.id) + "/development/inspect", { signal });
      if (!kinds.includes(kind) || !name || !slug || !folder) throw Error("Missing project details.");
      return { repoId: repo.id, name, kind, slug, folder };
    }, signal),
  });
  // Only explicit requests inspect installed code. Never start a stopped site or call a live provider.
  const installed = useQuery({
    queryKey: [getApiBase(), "workspace-local-extensions", running.map(s => s.id).sort()],
    enabled: false, retry: false,
    queryFn: ({ signal }) => readInPairs(running.flatMap(site => kinds.map(kind => ({ site, kind }))), async ({ site, kind }) => {
      const section = kind === "theme" ? "themes" : "plugins";
      const detail = await api.getWordPressManagedSite(site.id, section);
      if (detail.errors?.length || detail.site.id !== site.id) throw Error("Site unavailable.");
      return detail[section].map(({ name, version, status, slug }) => ({ siteId: site.id, kind, name, version, status, slug }));
    }, signal),
  });
  const rows = workspaceProjects(repos, sites, sources, saved ?? [], inspections.data?.results, installed.data?.results.flat());
  const filtered = filterProjects(rows, source, search);
  const visible = filtered.filter(row => kind === "all" || kind === row.kind);
  const unavailable = [catalog.error || !saved ? "extension library" : "", sitesQuery.error ? "site list" : "",
    repositories.error ? "repositories" : "", links.error ? "development links" : ""].filter(Boolean);
  async function unlink(row: Project, link: RepositoryPluginLink) {
    if (unlinking || !row.repo) return;
    setUnlinking(true);
    setFeedback(null);
    try {
      if (!await dialogs.confirm({
        title: "Unlink unavailable site?",
        description: `Remove the unavailable site link for ${row.name} from ${row.repo.name} (${link.folder === "." ? "repository root" : link.folder})? This stops its live updates. All files, Git history, library entries and other links stay in place.`,
        confirmLabel: "Unlink",
      })) return;
      await unlinkUnavailable(link);
      await Promise.all([
        client.invalidateQueries({ queryKey: [getApiBase(), "site-repository-development"] }),
        client.invalidateQueries({ queryKey: [getApiBase(), "wordpress-repository-development", link.repoId] }),
      ]);
      setFeedback({ error: false, text: `Unlinked ${row.name} from the unavailable site.` });
    } catch (error) {
      setFeedback({ error: true, text: error instanceof Error ? error.message : "Could not unlink the site. Refresh and try again." });
    } finally { setUnlinking(false); }
  }
  function refresh() {
    setFeedback(null);
    void catalog.refetch(); void sitesQuery.refetch();
    if (!demo) void repositories.refetch();
    if (!demo && anchor) void links.refetch();
    if (inspections.data && candidates.length) void inspections.refetch();
    if (source === "installed" && installed.data && running.length) void installed.refetch();
  }
  return <PluginPage title={narrow ? "All extensions" : "All themes & plugins"} onBack={onBack} backLabel="Back to sites" fill actions={[
    { label: "Extension library", icon: <Library className="h-4 w-4" />, onClick: onLibrary },
    { label: "Refresh", icon: <RefreshCw className="h-4 w-4" />, iconOnly: true, onClick: refresh, disabled: loading || inspections.isFetching || installed.isFetching },
  ]}>
    <div className="min-h-0 flex-1 overflow-y-auto">
      <section aria-label="Workspace projects" className="mx-auto min-w-0 max-w-6xl space-y-4 p-3 sm:p-5">
        <p className="text-sm text-text-secondary">Themes and plugins from your repositories and Extension library across all sites.</p>
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <div className="min-w-0 max-w-full overflow-x-auto"><FilterChips label="Extension type" value={kind} onChange={setKind} options={[
            { value: "all", label: "All", count: filtered.length },
            { value: "theme", label: "Themes", count: filtered.filter(row => row.kind === "theme").length },
            { value: "plugin", label: "Plugins", count: filtered.filter(row => row.kind === "plugin").length },
          ]} /></div>
          <input type="search" className={controlClass("compact", "w-full min-w-0 sm:flex-1 sm:min-w-48")} aria-label="Search themes and plugins" placeholder="Search projects, repositories or sites" value={search} onChange={e => setSearch(e.target.value)} />
          <Select aria-label="Project source" className={selectClass("compact", "w-full sm:w-48")} value={source} onChange={e => setSource(e.target.value as Source)}>
            <option value="all">All projects</option><option value="linked">Development links</option>
            <option value="library">Saved in library</option><option value="local">Local Git</option>
            <option value="unlinked">No linked site</option><option value="installed">Installed locally</option>
          </Select>
        </div>
        {feedback && <p role={feedback.error ? "alert" : "status"} className={feedback.error ? "text-sm text-status-error" : "text-sm text-text-secondary"}>{feedback.text}</p>}
        {unavailable.length > 0 && <p role="alert" className="text-sm text-status-warning">Could not load {unavailable.join(", ")}. Refresh to try again.</p>}
        {!demo && <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
          {other.length > 0 && source !== "installed" && <Btn size="sm" loading={inspections.isFetching} disabled={loading || inspections.isFetching}
            onClick={() => setPicker(candidates.map(repo => repo.id))}>Check repositories</Btn>}
          <Btn size="sm" loading={installed.isFetching} disabled={!running.length || installed.isFetching}
            onClick={() => { setSource("installed"); setKind("all"); setSearch(""); void installed.refetch(); }}>Check running sites ({running.length})</Btn>
          {source === "installed" && <Btn size="sm" onClick={() => setSource("all")}>Back to projects</Btn>}
        </div>}
        {demo && <p className="text-sm text-text-muted">Repository discovery and installed code checks are available on a connected workspace.</p>}
        {source === "installed" && <p className="text-sm text-text-secondary">Includes third-party extensions. Only running local sites can be checked. Stopped and live sites are skipped.</p>}
        {source === "installed" && !!installed.data?.failed.length && <p role="alert" className="text-sm text-status-warning">Could not read {installed.data.failed.map(({site,kind}) => site.name + " (" + kind + "s)").join(", ")}.</p>}
        {source !== "installed" && inspections.isFetching && <p role="status" className="text-xs text-text-muted">Looking for WordPress projects…</p>}
        {source !== "installed" && !!inspections.data?.failed.length && <p role="status" className="break-words text-sm text-text-secondary">
          Could not identify a single theme or plugin in {inspections.data.failed.map(repo => repo.name).join(", ")}. Check repository access or add a nested source in the Extension library.
        </p>}
        {loading || (source === "installed" && installed.isFetching) ? <p role="status">Loading…</p> : visible.length ?
          <><div aria-hidden="true" className="hidden gap-5 text-xs font-medium text-text-muted md:grid md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <span>Project</span><span>Repository and folder</span><span>{source === "installed" ? "Site and version" : "Development sites"}</span>
          </div>
          <ul aria-label="Themes and plugins" className="divide-y divide-border-default border-y border-border-default">
            {visible.map(row => {
              const link = !demo && source !== "installed" && row.repo && !sitesQuery.error && !links.error && !repositories.error
                ? unavailableLink(row, byRepo.get(row.repo.id)) : undefined;
              return <ProjectRow key={row.key} row={row} onUse={setUsing} installed={source === "installed"}
                onUnlink={link ? () => void unlink(row, link) : undefined} busy={unlinking} />;
            })}
          </ul></> : <p role="status" className="py-8 text-center text-sm text-text-secondary">
            {source === "installed" && !installed.data ? running.length ? "Choose Check running sites to see installed versions." : "No local sites are running." :
              search || kind !== "all" || source !== "all" ? "No matches for these filters." : "No projects yet. Add a source to the Extension library or link a repository in Development."}
          </p>}
        {picker && <Modal title="Check repositories" mobileSheet onClose={() => setPicker(null)}
          footer={<><Btn onClick={() => setPicker(null)}>Cancel</Btn><Btn variant="primary" disabled={!picker.length} onClick={() => {
            if (picker.length === candidates.length && candidates.every(r => picker.includes(r.id))) void inspections.refetch();
            setAdditional(picker); setPicker(null); setSearch(""); setSource("all"); setKind("all");
          }}>Check selected</Btn></>}>
          <p className="mb-2 text-sm text-text-secondary">Look for a theme or a root WordPress plugin without running code. Repositories named for themes or WordPress plugins are checked automatically. For nested plugins, add the source folder in the Extension library.</p>
          {other.map(repo => <label key={repo.id} className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={picker.includes(repo.id)} disabled={discoveryCandidate(repo.name)}
              onChange={e => setPicker(e.target.checked ? [...picker, repo.id] : picker.filter(id => id !== repo.id))} />
            <span className="break-all">{repo.name}</span>
          </label>)}
        </Modal>}
        {using && <LibraryUseOnSite entry={using} preset={presetFor(using)} onClose={() => setUsing(null)} onContinue={onUse} />}
      </section>
    </div>
  </PluginPage>;
}
