import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Check } from "lucide-react";
import { Btn, Field, InlineAlert, Modal, Select, selectClass } from "@zoer/plugin-ui/controls";
import { api } from "../../lib/api";
import { getApiBase } from "../../lib/api/_http";
import { stackClient } from "../../lib/api/stack-client";
import { cloneLink, normalizeGitUrl } from "../../lib/wordpress-stack/stack";
import type { LibraryEntry } from "../../lib/extension-library/library";
import type { LibraryPreset } from "../../lib/extension-library/presets";
import ChatInstructions from "./ChatInstructions";
import { linksOf } from "./repositoryPluginSelection";
import { checkExistingLink, checkRef, cleanFolder, developmentChatPrompt, matchingRepositories, slugProblem as checkSlug, type DevelopmentHandoff } from "./developmentHandoff";

const isLocal = (provider: string) => provider === "ddev" || provider === "kubernetes";

/**
 * Use a saved library plugin or theme on a local site: choose the site, the matching Repos
 * repository (or clone it there first), the source and installed folders, and review any build
 * command. Continuing opens Development with its link form filled in; nothing is linked, built,
 * installed or activated here.
 */
export default function LibraryUseOnSite({ entry, preset, onClose, onContinue }: { entry: LibraryEntry; preset: LibraryPreset | null; onClose: () => void; onContinue: (handoff: DevelopmentHandoff) => void }) {
  const sites = useQuery({ queryKey: [getApiBase(), "library-local-sites"], queryFn: () => api.listWordPressManagedSites(), retry: false });
  const repositories = useQuery({ queryKey: [getApiBase(), "development-repositories"], queryFn: () => stackClient.repositories(), retry: false });
  const localSites = (sites.data?.sites ?? []).filter(site => isLocal(site.provider));
  const [siteId, setSiteId] = useState(""), [repoId, setRepoId] = useState("");
  const [sourceFolder, setSourceFolder] = useState(entry.path), [installFolder, setInstallFolder] = useState(preset?.installFolder ?? entry.path), [slug, setSlug] = useState(entry.slug);
  const [command, setCommand] = useState(preset?.build.command ?? ""), [buildReviewed, setBuildReviewed] = useState(false), [refAccepted, setRefAccepted] = useState(false);
  const matches = useMemo(() => matchingRepositories(entry.repositoryUrl, repositories.data?.repositories ?? []), [entry.repositoryUrl, repositories.data]);
  useEffect(() => { if (!repoId && matches.length === 1) setRepoId(matches[0]!.id); if (repoId && !matches.some(repo => repo.id === repoId)) setRepoId(""); }, [matches, repoId]);
  useEffect(() => { if (!siteId && localSites.length === 1) setSiteId(localSites[0]!.id); }, [localSites.length]);
  const repo = matches.find(item => item.id === repoId), site = localSites.find(item => item.id === siteId);
  const git = useQuery({ queryKey: [getApiBase(), "repository-git", repoId], queryFn: () => stackClient.git(repoId), enabled: !!repoId, retry: false, staleTime: 15_000 });
  const siteLinks = useQuery({ queryKey: [getApiBase(), "site-repository-development", siteId], queryFn: () => stackClient.siteRepositories(siteId), enabled: !!siteId, retry: false });
  const installed = useQuery({ queryKey: [getApiBase(), `development-site-${entry.kind}s`, siteId], queryFn: () => api.getWordPressManagedSite(siteId, entry.kind === "theme" ? "themes" : "plugins"), enabled: site?.status === "running", retry: false, staleTime: 10_000 });
  const ref = checkRef(entry.ref, git.data);
  useEffect(() => setRefAccepted(false), [repoId]);
  useEffect(() => setBuildReviewed(false), [command]);
  const source = cleanFolder(sourceFolder), install = cleanFolder(installFolder);
  const slugProblem = checkSlug(slug);
  // The ref check must finish: a copy whose branch is still loading or unreadable needs the same explicit acknowledgement as a mismatch.
  const refPending = !!repo && git.isPending, refOpen = !!repo && !refPending && ref.state !== "match";
  const link = repo && site && !install.problem ? checkExistingLink(siteLinks.data?.repositories ?? [], { repoId: repo.id, siteId: site.id, slug, kind: entry.kind, folder: install.folder }) : null;
  const installedRow = (entry.kind === "theme" ? installed.data?.themes : installed.data?.plugins)?.find(row => row.slug === slug);
  const build = command.trim() ? { command: command.trim(), directory: preset?.build.directory ?? ".", note: preset && command.trim() === preset.build.command ? preset.build.note : "Runs from the repository root." } : null;
  const blocked = !site || !repo || !!source.problem || !!install.problem || !!slugProblem || link?.state === "other-repository" || !siteLinks.isSuccess || refPending || (refOpen && !refAccepted) || (!!build && !buildReviewed);
  const url = normalizeGitUrl(entry.repositoryUrl) ?? entry.repositoryUrl;
  const handoff: DevelopmentHandoff | null = site && repo ? {
    origin: "library", repoId: repo.id, repoName: repo.name, siteId: site.id, siteName: site.name, kind: entry.kind, slug, name: entry.name,
    sourceFolder: source.folder, installFolder: install.folder, repositoryUrl: url, ref: entry.ref, build: buildReviewed ? build : null, afterActivation: preset?.afterActivation ?? null,
    ...(link && link.state !== "none" && link.state !== "other-repository" && link.linkId ? { linkId: link.linkId } : {}),
  } : null;
  const target = `wp-content/${entry.kind}s/${slug}`;
  const repoSource = siteLinks.data?.repositories.find(item => item.id === repo?.id);
  const linkCount = (repoSource ? linksOf(repoSource).length : 0) + (link?.state === "none" ? 1 : 0);
  return <Modal mobileSheet size="wide" title={`Use ${entry.name} on a local site`} onClose={onClose} footer={<><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" disabled={blocked} onClick={() => handoff && onContinue(handoff)}>{link?.state === "same" || link?.state === "same-repo-other-folder" ? "Open existing link in Development" : "Continue in Development"}</Btn></>}>
    <div className="min-w-0 space-y-4 text-sm">
      <p className="text-text-secondary">{entry.kind === "theme" ? "Theme" : "Plugin"} from {url.replace("https://github.com/", "")} at {entry.ref}. Continuing opens Development with the link form filled in. Linking, builds, the reviewed update, activation and Push to live stay separate steps there.</p>
      <section aria-label="Local site" className="space-y-1">
        <label className="block space-y-1">Local site<Select searchable aria-label="Local site" className={selectClass("compact", "w-full")} value={siteId} onChange={event => setSiteId(event.target.value)} optionDetails={Object.fromEntries(localSites.map(item => [item.id, { description: `${item.status}${item.provider === "kubernetes" ? " · Kubernetes" : ""}` }]))}><option value="">Choose a local site</option>{localSites.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></label>
        {sites.error && <InlineAlert error={sites.error} onRetry={() => void sites.refetch()} />}
        {sites.isSuccess && !localSites.length && <p role="status" className="text-text-secondary">No local sites yet. Create a local site or a local copy of a live site in WordPress Manager first.</p>}
        {site && site.status !== "running" && <p className="text-xs text-text-muted">{site.name} is {site.status}. You can link it now; start it before reviewing the update.</p>}
      </section>
      <section aria-label="Repository" className="space-y-1">
        {repositories.isPending && <p role="status" className="text-text-secondary">Looking for the repository in Repos…</p>}
        {repositories.error && <InlineAlert error={repositories.error} onRetry={() => void repositories.refetch()} />}
        {repositories.isSuccess && !matches.length && <div role="status" className="space-y-2 rounded-lg border border-border-default p-3"><p>{url.replace("https://github.com/", "")} is not in Repos yet. Clone it there{entry.ref !== "HEAD" ? ` on ${entry.ref}` : ""}, then check again. Private repositories need your GitHub connection in Repos.</p><div className="flex flex-wrap items-center gap-3"><a className="inline-flex min-h-11 items-center text-accent underline sm:min-h-0" href={cloneLink({ resource: "git:directory", url, ...(entry.ref !== "HEAD" ? { ref: entry.ref } : {}) })} target="_blank" rel="noreferrer">Clone {url.replace("https://github.com/", "")} in Repos</a><Btn size="sm" loading={repositories.isFetching} onClick={() => void repositories.refetch()}>Check again</Btn></div></div>}
        {matches.length > 1 && <label className="block space-y-1">Repository in Repos<Select aria-label="Repository in Repos" className={selectClass("compact", "w-full")} value={repoId} onChange={event => setRepoId(event.target.value)}><option value="">Choose one of {matches.length} copies</option>{matches.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</Select></label>}
        {repo && <p className="flex items-center gap-1.5"><Check className="h-4 w-4 text-status-success" aria-hidden="true" />Repos: {repo.name}{git.data ? ` · on ${ref.current ?? "an unknown revision"}` : ""}{git.data?.dirty ? " · saved changes not committed" : ""}</p>}
        {refPending && <p role="status" className="text-text-secondary">Checking which branch the Repos copy is on…</p>}
        {refOpen && <div role="alert" className="space-y-1 text-status-warning"><p className="flex items-start gap-1"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{ref.state === "mismatch"
          ? <>The library entry asks for {entry.ref === "HEAD" ? "the default branch" : entry.ref}; the Repos copy is on {ref.current ?? "another revision"}. Switch it in Repos, or use its files as they are.</>
          : <>The Repos copy's branch could not be confirmed as {entry.ref === "HEAD" ? "the default branch" : entry.ref}{git.error ? " (it could not be read)" : ""}. Check it in Repos, or use its files as they are.</>}</p>
          {git.error && <Btn size="sm" loading={git.isFetching} onClick={() => void git.refetch()}>Check the branch again</Btn>}
          <label className="flex min-h-11 items-center gap-2 text-text-primary"><input type="checkbox" checked={refAccepted} onChange={event => setRefAccepted(event.target.checked)} />{ref.state === "mismatch" ? "Use the Repos copy as it is" : "Use the Repos copy without confirming its branch"}</label></div>}
      </section>
      <section aria-label="Folders" className="grid gap-3 sm:grid-cols-3">
        <div><Field label="Source folder" value={sourceFolder} onChange={setSourceFolder} placeholder="." />{source.problem ? <p role="alert" className="mt-1 text-xs text-status-error">{source.problem}</p> : <p className="mt-1 text-xs text-text-muted">Where you edit the code.</p>}</div>
        <div><Field label="Installed folder" value={installFolder} onChange={setInstallFolder} placeholder="dist/my-plugin" />{install.problem ? <p role="alert" className="mt-1 text-xs text-status-error">{install.problem}</p> : <p className="mt-1 text-xs text-text-muted">{install.folder === source.folder ? "Installed as saved." : "Build output that is installed."}</p>}</div>
        <div><Field label={`Installed ${entry.kind} folder name`} value={slug} onChange={setSlug} />{slugProblem ? <p role="alert" className="mt-1 text-xs text-status-error">{slugProblem}</p> : <p className="mt-1 break-all text-xs text-text-muted">{target}</p>}</div>
      </section>
      {link?.state === "other-repository" && <p role="alert" className="text-status-error">{target} on {site?.name} is already developed from {link.repoName} (folder {link.folder}). Unlink it there first; nothing is replaced from the library.</p>}
      {link?.state === "same" && <p role="status" className="text-text-secondary">This folder is already linked to {target}. Development opens that link.</p>}
      {link?.state === "same-repo-other-folder" && <p role="status" className="text-status-warning">{target} is already linked to folder {link.folder} of {repo?.name}. Development opens that link unchanged; switch its folder there with Change site link if you mean to.</p>}
      {link?.state === "none" && installedRow && <p role="status" className="text-status-warning">{site?.name} already has a {entry.kind} in {target} ({installedRow.version || "unknown version"}, {installedRow.status}). Linking changes nothing; a reviewed update would replace its files and keep the previous code for rollback.</p>}
      {siteLinks.error && <InlineAlert error={siteLinks.error} onRetry={() => void siteLinks.refetch()} />}
      <section aria-label="Build settings" className="space-y-2 rounded-lg border border-border-default p-3">
        <h3 className="font-medium text-text-heading">Build settings</h3>
        <Field label="Build command (optional)" value={command} onChange={setCommand} placeholder="Blank: install the folder as saved" />
        {build ? <>
          <p className="text-xs text-text-secondary">{build.note} {preset ? "This preset's command is built into WordPress Manager; library manifests never supply commands." : ""}</p>
          <label className="flex min-h-11 items-start gap-2"><input type="checkbox" className="mt-1" checked={buildReviewed} onChange={event => setBuildReviewed(event.target.checked)} /><span>I reviewed this command. Fill it into Development → Builds, where it runs only after I save the build settings.</span></label>
        </> : <p className="text-xs text-text-muted">Without a build, the installed folder is used as saved.</p>}
      </section>
      {preset && <details className="rounded-lg border border-border-default p-3"><summary data-zoer-disclosure="" className="cursor-pointer font-medium text-text-heading">After activation: {preset.afterActivation.title}</summary><ol className="mt-2 list-inside list-decimal space-y-1 text-text-secondary">{preset.afterActivation.steps.map(step => <li key={step}>{step}</li>)}</ol></details>}
      {handoff && <ChatInstructions label="Reusable chat prompt" text={developmentChatPrompt({ ...handoff, build: handoff.build ?? (build && buildReviewed ? build : null), linkId: handoff.linkId ?? null, linked: link?.state !== "none", linkCount })} />}
    </div>
  </Modal>;
}
