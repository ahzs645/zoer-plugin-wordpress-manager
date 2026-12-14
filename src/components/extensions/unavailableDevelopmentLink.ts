import { json } from "../../lib/api/_http";
import { linkKind, linksOf, type RepositoryPluginLink, type SiteRepositorySource } from "./repositoryPluginSelection";
import type { Project } from "./workspaceExtensions";

// Keep inaccessible site details out of the project list. Never pick among multiple anonymous links.
export function unavailableLink(row: Project, source?: SiteRepositorySource) {
  if (!row.linked || !source || source.id !== row.repo?.id) return;
  const missing = linksOf(source).filter(link =>
    link.repoId === source.id && linkKind(link) === row.kind && link.folder === row.folder && link.slug === row.slug &&
    !row.targets.some(target => target.site.id === link.siteId));
  const link = missing[0];
  if (missing.length === 1 && link?.id?.trim() && link.siteId) return link;
}

type Development = { busy: boolean; sites: { id: string }[]; links: RepositoryPluginLink[] };

// A link can be edited in place while the confirmation is open. Recheck the target before deleting.
// The host interprets an absent or empty linkId as unlinking the entire repository.
export async function unlinkUnavailable(link: RepositoryPluginLink, request = json) {
  if (!link.id?.trim() || !link.repoId || !link.siteId) throw Error("Missing development link. Refresh and try again.");
  const base = "/wordpress-manager/repositories/" + encodeURIComponent(link.repoId) + "/development";
  const current = await request<Development>(base);
  if (current.busy !== false) throw Error("Wait for the current development operation to finish.");
  const matches = current.links?.filter(item => item.id === link.id);
  const target = matches?.[0];
  if (matches?.length !== 1 || !target || target.repoId !== link.repoId || target.siteId !== link.siteId ||
      target.slug !== link.slug || target.folder !== link.folder || linkKind(target) !== linkKind(link) ||
      !Array.isArray(current.sites) || current.sites.some(site => site.id === link.siteId)) {
    throw Error("The link or site changed. Refresh and check the project before unlinking.");
  }
  const result = await request<{ ok: boolean }>(base + "?linkId=" + encodeURIComponent(link.id), { method: "DELETE" });
  if (!result?.ok) throw Error("Could not confirm the unlink. Refresh to check the project.");
}
