import { describe, expect, test } from "bun:test";
import { ApiError } from "../src/lib/api/_http";
import { checkThemeCreation, checkThemeReview, isSavedButNotLinked, isStaleThemeReview, repositoryNameProblem, themeLimitProblem } from "../src/lib/api/theme-repository-client";
import { checkExistingLink, checkRef, cleanFolder, developmentChatPrompt, developmentHref, matchingRepositories, reposHref, resourceToken, slugProblem, themeGitChatPrompt } from "../src/components/extensions/developmentHandoff";
import { BRANDKIT_DOWNLOADS, presetFor } from "../src/lib/extension-library/presets";
import { extensionEntry, parseManifest, libraryEntries, LIBRARY_KIND } from "../plugin/worker/lib/extension-library.js";

const review = { slug: "maple", folder: "themes/maple", name: "Maple", version: "1.2.0", files: 14, bytes: 20480, fingerprint: "f".repeat(64), repositoryName: "maple-theme" };
const created = { repositoryId: "repo-1", name: "maple-theme", commit: "a".repeat(40), folder: ".", slug: "maple", siteId: "site-a", linkId: "link-1" };
const repos = [
  { id: "r1", name: "brandkit", href: "", gitUrl: "https://github.com/ahzs645/brandkit.git", attachedComputers: [] },
  { id: "r2", name: "brandkit-fork", href: "", gitUrl: "git@github.com:AHZS645/Brandkit", attachedComputers: [] },
  { id: "r3", name: "other", href: "", gitUrl: "https://github.com/ahzs645/other", attachedComputers: [] },
  { id: "r4", name: "local only", href: "", gitUrl: null, attachedComputers: [] },
];
const git = (over: object = {}) => ({ url: null, defaultBranch: "main", branch: "main", head: "0123456789abcdef", tags: ["v1"], dirty: false, ...over });

describe("Start local Git for an installed theme", () => {
  test("accepts only a review of the requested theme", () => {
    expect(checkThemeReview("maple", review)).toMatchObject({ slug: "maple", fingerprint: review.fingerprint, repositoryName: "maple-theme" });
    expect(checkThemeReview("maple", { ...review, name: "" }).name).toBe("maple");
    for (const bad of [null, { ...review, slug: "other" }, { ...review, fingerprint: "" }, { ...review, files: -1 }, { ...review, bytes: "1" }, { ...review, repositoryName: undefined }]) expect(() => checkThemeReview("maple", bad)).toThrow();
  });
  test("creation must confirm the same site and theme with a commit and link", () => {
    expect(checkThemeCreation("site-a", "maple", created).linkId).toBe("link-1");
    expect(() => checkThemeCreation("site-b", "maple", created)).toThrow("instead of maple");
    expect(() => checkThemeCreation("site-a", "birch", created)).toThrow();
    for (const key of ["repositoryId", "commit", "linkId", "folder"]) expect(() => checkThemeCreation("site-a", "maple", { ...created, [key]: "" })).toThrow("Check Repos");
  });
  test("repository names and stale reviews", () => {
    expect(repositoryNameProblem("maple-theme")).toBeNull();
    for (const name of ["", "  ", "a/b", "a\\b", "..", "x".repeat(101), "tab\there"]) expect(repositoryNameProblem(name)).not.toBeNull();
    expect(isStaleThemeReview(new ApiError("Conflict", 409))).toBe(true);
    expect(isStaleThemeReview(new ApiError("Refused", 400, undefined, { code: "theme_review_stale" }))).toBe(true);
    expect(isStaleThemeReview(new Error("The theme changed since the review; review again."))).toBe(true);
    expect(isStaleThemeReview(new ApiError("Disk full", 500))).toBe(false);
  });
  test("the host's 409s are only stale when the review changed or expired, or a bare Conflict", () => {
    for (const stale of ["Conflict", "conflict.", "The theme changed since the review.", "The review expired. Review the theme again.", "Theme fingerprint does not match.", ""]) expect(isStaleThemeReview(new ApiError(stale, 409))).toBe(true);
    expect(isStaleThemeReview(new ApiError("Refused", 409, undefined, { code: "review_expired" }))).toBe(true);
    const saved = new ApiError("The local commit abc1234 was saved in Repos as maple-theme. Linking failed: site is busy.", 409, undefined, { code: "conflict" });
    for (const other of [saved, new ApiError("A repository named maple-theme already exists.", 409), new ApiError("Plugin exceeds development limits.", 409), new ApiError("Unsupported plugin path.", 409), new ApiError("Site is busy", 409, undefined, { code: "conflict" })]) expect(isStaleThemeReview(other)).toBe(false);
    expect(isSavedButNotLinked(saved)).toBe(true);
    expect(isSavedButNotLinked(new ApiError("Conflict", 409))).toBe(false);
  });
  test("the host's actual stale-review 409 messages are stale", () => {
    expect(isStaleThemeReview(new ApiError("Review this theme again before creating its repository.", 409))).toBe(true);
    expect(isStaleThemeReview(new ApiError("The theme changed. Review its current files again.", 409))).toBe(true);
  });
  test("theme limits are explained without asking to edit the site", () => {
    for (const text of ["Plugin exceeds development limits.", "Unsupported plugin path."]) {
      const help = themeLimitProblem(new ApiError(text, 409));
      expect(help).toContain("8 MiB and 1,000 files");
      expect(help).toContain("site is unchanged");
      expect(help).not.toMatch(/edit|delete|remove/i);
    }
    expect(themeLimitProblem(new ApiError("Conflict", 409))).toBeNull();
  });
});

describe("Extension library → Development handoff", () => {
  test("matches Repos copies by Git remote, not by name", () => {
    expect(matchingRepositories("https://github.com/ahzs645/brandkit", repos).map(repo => repo.id)).toEqual(["r1", "r2"]);
    expect(matchingRepositories("https://github.com/ahzs645/missing", repos)).toEqual([]);
  });
  test("validates the Repos copy's ref", () => {
    expect(checkRef("main", git()).state).toBe("match");
    expect(checkRef("v1", git({ branch: null })).state).toBe("match");
    expect(checkRef("0123456", git({ branch: null })).state).toBe("match");
    expect(checkRef("main", git({ branch: "feature" }))).toEqual({ state: "mismatch", current: "feature" });
    expect(checkRef("HEAD", git()).state).toBe("match");
    expect(checkRef("HEAD", git({ branch: "feature" })).state).toBe("mismatch");
    expect(checkRef("main", undefined).state).toBe("unknown");
  });
  test("folders follow the host link rule, including nested and built folders", () => {
    for (const good of [".", "dist/wordpress/brandkit-downloads", "wordpress/brandkit-downloads", "_build/v1.2", "-x/a.b_c", "x".repeat(240)]) expect(cleanFolder(good)).toEqual({ folder: good, problem: null });
    expect(cleanFolder("  theme  ")).toEqual({ folder: "theme", problem: null });
    for (const bad of ["", "/", "./dist", "dist/", "../x", "/abs", "a/../b", "a/./b", "a\\b", ".git/hooks", "a/.hidden", "a//b", "node_modules/x", "a/node_modules", "a b", "a?b", "é", "x".repeat(241)]) expect(cleanFolder(bad).problem).not.toBeNull();
    expect(cleanFolder("/").folder).toBe("/");
  });
  test("installed folder names follow the host slug rule", () => {
    for (const good of ["brandkit-downloads", "a", "0theme", "a".repeat(80)]) expect(slugProblem(good)).toBeNull();
    for (const bad of ["", "-a", "My-Plugin", "a_b", "a.b", "a".repeat(81), "zoer-connect"]) expect(slugProblem(bad)).not.toBeNull();
    expect(slugProblem("brandkit_downloads")).toContain("brandkit-downloads");
  });
  test("resource tokens are encoded as Zoer encodes them", () => {
    expect(resourceToken("site", "ddev:maple.local")).toBe("@site:ddev%3Amaple%2Elocal");
    expect(resourceToken("repo", "r/1 x")).toBe("@repo:r%2F1%20x");
  });
  test("an existing link of the site folder is shown, never replaced", () => {
    const sources = [
      { id: "r1", name: "brandkit", linked: true, link: null, links: [{ repoId: "r1", siteId: "s", slug: "brandkit-downloads", folder: "dist/wordpress/brandkit-downloads", id: "l1" }, { repoId: "r1", siteId: "s", slug: "brandkit-downloads", folder: "theme", kind: "theme" as const, id: "l2" }] },
      { id: "r3", name: "other", linked: true, link: { repoId: "r3", siteId: "s", slug: "taken", folder: "." } },
    ];
    const target = { repoId: "r1", siteId: "s", slug: "brandkit-downloads", kind: "plugin" as const, folder: "dist/wordpress/brandkit-downloads" };
    expect(checkExistingLink(sources, target)).toEqual({ state: "same", linkId: "l1" });
    expect(checkExistingLink(sources, { ...target, folder: "wordpress/brandkit-downloads" })).toEqual({ state: "same-repo-other-folder", folder: "dist/wordpress/brandkit-downloads", linkId: "l1" });
    expect(checkExistingLink(sources, { ...target, slug: "taken" })).toEqual({ state: "other-repository", repoName: "other", folder: "." });
    expect(checkExistingLink(sources, { ...target, siteId: "elsewhere" })).toEqual({ state: "none" });
  });
  test("links and chat instructions name the exact repository, site, folders and link", () => {
    expect(developmentHref({ siteId: "s 1", repoId: "r/1", linkId: "l1" })).toBe("/#/plugins/wordpress-manager?site=s+1&tab=development&repo=r%2F1&link=l1");
    expect(reposHref("r/1", "log")).toBe("/#/repos/r%2F1/log");
    const base = { repoName: "brandkit", repoId: "r1", siteName: "Maple Grove", siteId: "s", kind: "plugin" as const, slug: "brandkit-downloads", sourceFolder: "wordpress/brandkit-downloads", installFolder: "dist/wordpress/brandkit-downloads", linkId: "l1", build: BRANDKIT_DOWNLOADS.build };
    const one = developmentChatPrompt({ ...base, siteId: "ddev.s", siteName: 'Maple "Grove"', linkCount: 1 });
    expect(one.split("\n")[0]).toBe("@wordpress @site:ddev%2Es @repo:r1");
    for (const part of ['"Maple \\"Grove\\""', "site ID ddev.s", '"brandkit" (repository ID r1)', "Source folder: wordpress/brandkit-downloads", "dist/wordpress/brandkit-downloads (build output) becomes wp-content/plugins/brandkit-downloads",
      "call wordpress_development_status with repository r1", "site ddev.s, kind plugin, slug brandkit-downloads and folder dist/wordpress/brandkit-downloads (link ID l1)", "pass its link_id to wordpress_development_review and wordpress_development_apply",
      "stop and tell me; do not use another link or fall back", "do not call wordpress_development_link again", "npm ci && npm run build:wordpress", "keep the saved job", "before calling wordpress_development_build", "takes no command", "wordpress_development_build_status",
      "only after I separately approve", "Only the chat that created this repository with wordpress_theme_repository_create may commit to it directly", "reviewed Commit", "publish the source unless I ask separately"]) expect(one).toContain(part);
    expect(one).not.toContain("required: this repository");
    const several = developmentChatPrompt({ ...base, linkCount: 3 });
    expect(several).toContain("(required: this repository has 3 links)");
    expect(several).not.toContain("do not use wordpress_development_review");
    const unlinked = developmentChatPrompt({ ...base, linkId: null, linked: false });
    expect(unlinked).toContain("Only when I ask, and after status shows no link with site s, kind plugin, slug brandkit-downloads and folder dist/wordpress/brandkit-downloads, call wordpress_development_link once");
    expect(unlinked).toContain("It only adds a link; read status again and use the new link_id. Never change or remove another link.");
    const plain = developmentChatPrompt({ ...base, build: null });
    expect(plain).toContain("If no Build job is saved, the committed folder is installed as saved.");
    expect(plain).not.toContain("I reviewed");
    expect(developmentChatPrompt({ ...base, afterActivation: BRANDKIT_DOWNLOADS.afterActivation })).toContain("Media → Brand kits");
    expect(one).not.toMatch(/password|secret|credential/i);
  });
  test("chat can start local Git for a theme with the named site only", () => {
    const text = themeGitChatPrompt({ siteId: "ddev.s", siteName: "Maple Grove", slug: "maple", themeName: "Maple", repositoryName: "maple-theme" });
    expect(text.split("\n")[0]).toBe("@wordpress @site:ddev%2Es");
    for (const part of ["Full access", "wordpress_theme_repository_review with site_id ddev.s and slug maple", "Only after I confirm the repository name (suggested \"maple-theme\")", "wordpress_theme_repository_create", "review's fingerprint", "no remote, push or site change", "Site Editor changes", "reviewed Commit"]) expect(text).toContain(part);
    expect(text).not.toContain("@repo:");
  });
});

describe("Brand kit downloads preset", () => {
  test("is an ordinary, valid library entry with a separate built install folder", () => {
    const entry = extensionEntry(BRANDKIT_DOWNLOADS.entry);
    expect(entry).toMatchObject({ kind: "plugin", slug: "brandkit-downloads", repositoryUrl: "https://github.com/ahzs645/brandkit", ref: "main", path: "wordpress/brandkit-downloads" });
    expect(BRANDKIT_DOWNLOADS.installFolder).toBe("dist/wordpress/brandkit-downloads");
    expect(BRANDKIT_DOWNLOADS.installFolder).not.toMatch(/\.zip$/);
    expect(BRANDKIT_DOWNLOADS.build).toMatchObject({ command: "npm ci && npm run build:wordpress", directory: "." });
    const steps = BRANDKIT_DOWNLOADS.afterActivation.steps;
    expect(steps[0]).toContain("Media → Brand kits");
    expect(steps[0]).toContain("ZIP");
    expect(steps.slice(1).join(" ")).toMatch(/Brand kit download[\s\S]*select the kit and the file[\s\S]*Preview/);
    expect(presetFor(entry)?.id).toBe("brandkit-downloads");
    expect(presetFor({ ...entry, ref: "next" })).toBeNull();
    expect(presetFor({ ...entry, path: "dist/wordpress/brandkit-downloads" })).toBeNull();
  });
  test("manifest format is unchanged: entries carry no build commands", () => {
    const manifest = parseManifest({ schemaVersion: 1, repositories: [BRANDKIT_DOWNLOADS.entry], manifests: [] });
    expect(Object.keys(manifest.repositories[0]!).sort()).toEqual(["description", "kind", "name", "path", "ref", "repositoryUrl", "slug"]);
    const records = [{ id: "x", kind: LIBRARY_KIND, title: "Brand kit", data: { v: 1, type: "repository", entry: manifest.repositories[0] } }];
    expect(presetFor(libraryEntries(records)[0]!)?.installFolder).toBe("dist/wordpress/brandkit-downloads");
  });
});
