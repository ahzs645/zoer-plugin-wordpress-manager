import { expect, test } from "bun:test";
import { unavailableLink, unlinkUnavailable } from "../src/components/extensions/unavailableDevelopmentLink";
import { BRANDKIT_DOWNLOADS } from "../src/lib/extension-library/presets";
import { discoveryCandidate, workspaceProjects, filterProjects, readInPairs, type Site, type Installed } from "../src/components/extensions/workspaceExtensions";

const sites: Site[] = [
  { id: "a", name: "First", provider: "ddev", status: "running" },
  { id: "b", name: "Second", provider: "kubernetes", status: "stopped" },
];
const repo = { id: "project", name: "My source" };
const link = { id: "l1", siteId: "a", repoId: repo.id, slug: "acme", folder: "." };
const other = { ...link, id: "l2", siteId: "b" };
const source = { ...repo, linked: false, link: null, links: [link, other] };
const saved = BRANDKIT_DOWNLOADS.entry;
const installed: Installed = { name: "Acme", slug: "acme", siteId: "a", kind: "plugin", status: "active", version: "3.1" };

test("one project across multiple sites keeps the exact links even with no current site", () => {
  const result = workspaceProjects([repo], sites, [source], []);
  expect(result).toHaveLength(1);
  expect(result[0]?.targets.map(t => [t.site.status, t.linkId])).toEqual([["running", "l1"], ["stopped", "l2"]]);
  expect(filterProjects(result, "local", "Second acme")).toHaveLength(1);
  expect(filterProjects(result, "linked", "my SOURCE")).toHaveLength(1);
  expect(filterProjects(result, "unlinked", "")).toHaveLength(0);
});

test("kind, folder and repository distinguish identical slugs, including old plugin links", () => {
  const distinct = { id: "another", name: "Other" };
  const rows = workspaceProjects([repo, distinct], sites, [
    { ...source, links: [link, { ...link, kind: "theme" }, { ...other, folder: "dist/acme" }] },
    { ...distinct, linked: true, link: { ...link, repoId: distinct.id, siteId: "c" } },
  ], []);
  expect(rows).toHaveLength(4);
  expect(rows.filter(r => r.kind === "theme")).toHaveLength(1);
  expect(filterProjects(rows, "all", "dist/acme")).toHaveLength(1);
});

test("no links to invisible sites or repositories, and no cross-repository links", () => {
  expect(workspaceProjects([], sites, [source], [])).toEqual([]);
  expect(workspaceProjects([repo], sites, [{...source, links: [{...link,repoId:"other"}]}], [])).toEqual([]);
  const [row] = workspaceProjects([repo], [], [source], []);
  expect(row?.linked).toBe(true);
  expect(row?.targets).toEqual([]);
  expect(JSON.stringify(row)).not.toContain("l1");
});

test("Brandkit source and installed folder resolve together, preserving repos, paths and refs", () => {
  const remote = { ...repo, gitUrl: saved.repositoryUrl + ".git" };
  const actual = { ...source, links: [{ ...link, slug: saved.slug, folder: BRANDKIT_DOWNLOADS.installFolder }] };
  const rows = workspaceProjects([remote], sites, [actual], [saved, { ...saved, path: "other" }]);
  expect(rows).toHaveLength(2);
  expect(filterProjects(rows,"linked","wordpress/brandkit-downloads")[0]?.saved).toEqual(saved);
  expect(filterProjects(rows, "local", "")).toHaveLength(0);
  const refs = workspaceProjects([remote], sites, [actual], [saved, {...saved, ref: "release"}]);
  expect(filterProjects(refs, "library", "release")).toHaveLength(1);
  expect(filterProjects(refs, "linked", "")[0]?.saved).toBeUndefined();
  const ambiguous = workspaceProjects([remote, {...remote, id:"two"}], sites, [actual], [saved]);
  expect(filterProjects(ambiguous, "library", "")[0]?.repo).toBeUndefined();
  expect(workspaceProjects([], [], [], [saved])[0]?.name).toBe(saved.name);
});

test("detected unlinked projects remain available without a site", () => {
  const rows = workspaceProjects([repo], [], [], [], [{...link, kind:"theme", name:"Unlinked"}]);
  expect(filterProjects(rows, "unlinked", "Unlinked")).toHaveLength(1);
  expect(filterProjects(rows, "linked", "")).toHaveLength(0);
});

test("installed code is separate from project ownership and matches by site, kind and slug", () => {
  const rows = workspaceProjects([repo], sites, [source], [], [], [
    installed, {...installed, siteId:"b"}, {...installed, kind:"theme"}, {...installed, slug:"third-party"},
  ]);
  expect(filterProjects(rows, "all", "")).toHaveLength(1);
  expect(filterProjects(rows, "installed", "")).toHaveLength(3);
  expect(filterProjects(rows,"linked","")[0]?.targets.map(t => t.installed?.version)).toEqual(["3.1", undefined]);
  expect(filterProjects(rows,"installed","third-party")[0]?.repo).toBeUndefined();
});

test("discovery limits concurrency and still reports individual failures", async () => {
  let active=0, peak=0;
  const controller = new AbortController();
  const run = () => readInPairs([1,2,3,4,5], async item => {
    peak = Math.max(peak, ++active);
    await Bun.sleep(3);
    --active;
    if(item === 2) throw Error("unknown");
    return item;
  }, controller.signal);
  const result = await run();
  expect(peak).toBe(2);
  expect(result.failed).toEqual([2]);
  expect(result.results.sort()).toEqual([1,3,4,5]);
  controller.abort();
  expect((await run()).results).toEqual([]);
});


test("repository names prompt inspection, never a claim about their contents", () => {
  for (const name of ["owner/college-theme", "wp-plugin", "Agency WordPress-plugin"]) expect(discoveryCandidate(name)).toBe(true);
  for (const name of ["zoer-plugin-wordpress-manager", "files", "theme-test.txt"]) expect(discoveryCandidate(name)).toBe(false);
  expect(workspaceProjects([{ ...repo, name: "college-theme" }], [], [], [])).toEqual([]);
});

test("site inventories often return a raw slug in the name field", () => {
  const slug = "over-the-edge-newspaper";
  const installedOnly = workspaceProjects([], sites, [], [], [], [{...installed, kind: "theme", name: slug, slug}]);
  expect(installedOnly[0]?.name).toBe("Over The Edge Newspaper");
});

test("unavailable links are specific to the project and never inferred from a stopped site", () => {
  const [row] = workspaceProjects([repo], sites, [source], []);
  expect(unavailableLink(row!, source)).toBeUndefined();
  const missing = { ...other, id: "gone", siteId: "archived" };
  const mixed = { ...source, links: [link, other, missing, { ...missing, id: "theme", kind: "theme" as const }] };
  const projects = workspaceProjects([repo], sites, [mixed], []);
  const plugin = projects.find(item => item.kind === "plugin")!;
  expect(unavailableLink(plugin, mixed)).toEqual(missing);
  expect(plugin.targets.map(t => t.site.id)).toEqual(["a", "b"]);
  expect(unavailableLink(projects.find(item => item.kind === "theme")!, mixed)?.id).toBe("theme");
  expect(unavailableLink(plugin, { ...mixed, id: "other" })).toBeUndefined();
  expect(unavailableLink(plugin, { ...mixed, links: [...mixed.links, { ...missing, id: "another", siteId: "gone2" }] })).toBeUndefined();
  expect(unavailableLink(plugin, { ...mixed, links: [{ ...missing, id: undefined }] })).toBeUndefined();
  expect(JSON.stringify(projects)).not.toContain("archived");
});

test("unlink rechecks the specific unavailable link and never requests a repository-wide delete", async () => {
  const target = { ...link, id: "one&two", repoId: "my/repo" };
  const calls: string[] = [];
  await unlinkUnavailable(target, async <T>(path: string, init?: RequestInit) => {
    calls.push((init?.method ?? "GET") + " " + path);
    return (init ? { ok: true } : { links: [other, target], busy: false, sites: [sites[1]] }) as T;
  });
  const path = "/wordpress-manager/repositories/my%2Frepo/development";
  expect(calls).toEqual(["GET " + path, "DELETE " + path + "?linkId=one%26two"]);
  for (const id of [undefined, "", "  "]) {
    await expect(unlinkUnavailable({ ...target, id }, async () => { calls.push("unexpected"); throw Error(); })).rejects.toThrow("Missing");
  }
  expect(calls).toHaveLength(2);
});

test("a restored site, busy repository or changed target blocks unlink after confirmation", async () => {
  for (const state of [
    { busy: true }, { busy: undefined }, { sites }, { sites: undefined }, { links: [] }, { links: [link, link] },
    ...[{ folder: "new" }, { slug: "new" }, { id: "new" }, { kind: "theme" }, { repoId: "new" }, { siteId: "new" }]
      .map(change => ({ links: [{ ...link, ...change }] })),
  ]) {
    let calls = 0;
    await expect(unlinkUnavailable(link, async <T>() => {
      calls++;
      return { links: [link], busy: false, sites: [], ...state } as T;
    })).rejects.toThrow(/Wait|changed/);
    expect(calls).toBe(1);
  }
});
