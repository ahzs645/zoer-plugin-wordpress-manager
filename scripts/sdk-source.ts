#!/usr/bin/env bun
/**
 * Where the Zoer SDK packages come from, the same way ahzs645/zoer-plugins does it. The
 * package.json `overrides` block is the single place that decides it: every `@zoer/*`
 * dependency (direct, or transitive inside the SDK itself) resolves through a release
 * tarball, never through a registry or a sibling checkout.
 *
 *   bun run sdk check                 every @zoer/* dependency is overridden by one SDK release
 *   bun run sdk use release <version> overrides and @zoer/* dependencies -> that sdk-v<version>
 *                                     release, then `bun install` so bun.lock records the new
 *                                     integrity hashes; commit both files together
 */
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

export const SDK_PACKAGES = ["@zoer/api-types", "@zoer/plugin-contracts", "@zoer/plugin-sdk", "@zoer/plugin-cli", "@zoer/plugin-ui"] as const;
export const RELEASE_REPOSITORY = "ahzs645/zoer-plugins";
const root = resolve(import.meta.dir, "..");
const manifestPath = join(root, "package.json");
const DEPENDENCY_FIELDS = ["dependencies", "devDependencies", "peerDependencies"] as const;

/** `@zoer/plugin-sdk` + `0.3.0` -> `zoer-plugin-sdk-0.3.0.tgz` (the `bun pm pack` name). */
export const tarballName = (name: string, version: string) => `${name.replace(/^@/, "").replace("/", "-")}-${version}.tgz`;
export const releaseUrl = (name: string, version: string, repository = RELEASE_REPOSITORY) =>
  `https://github.com/${repository}/releases/download/sdk-v${version}/${tarballName(name, version)}`;

type PackageJson = { overrides?: Record<string, string> } & Partial<Record<(typeof DEPENDENCY_FIELDS)[number], Record<string, string>>>;

/** Returns problems; empty when every @zoer/* dependency resolves through one SDK release. */
export function checkSdkSource(manifest: PackageJson): string[] {
  const problems: string[] = [];
  const overrides = manifest.overrides ?? {};
  const versions = new Set<string>();
  for (const name of SDK_PACKAGES) {
    const spec = overrides[name];
    if (!spec) { problems.push(`package.json overrides has no entry for ${name}`); continue; }
    const release = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/releases\/download\/sdk-v([^/]+)\/(.+)$/.exec(spec);
    if (!release) { problems.push(`${name}: override ${spec} must be an sdk-v<version> release URL`); continue; }
    versions.add(release[1]!);
    if (release[2] !== tarballName(name, release[1]!)) problems.push(`${name}: release asset ${release[2]} should be ${tarballName(name, release[1]!)}`);
  }
  if (versions.size > 1) problems.push(`SDK overrides mix versions: ${[...versions].join(", ")}`);
  for (const field of DEPENDENCY_FIELDS) {
    for (const [name, spec] of Object.entries(manifest[field] ?? {})) {
      if (!name.startsWith("@zoer/")) continue;
      if (!(SDK_PACKAGES as readonly string[]).includes(name)) problems.push(`${field}: ${name} is not an SDK package`);
      else if (!versions.has(spec)) problems.push(`${field}: ${name}@${spec} must name the overridden SDK version (${[...versions].join(", ")})`);
    }
  }
  return problems;
}

async function useRelease(version: string) {
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as PackageJson & Record<string, unknown>;
  manifest.overrides = { ...manifest.overrides, ...Object.fromEntries(SDK_PACKAGES.map(name => [name, releaseUrl(name, version)])) };
  for (const field of DEPENDENCY_FIELDS) {
    const dependencies = manifest[field];
    if (!dependencies) continue;
    for (const name of Object.keys(dependencies)) if ((SDK_PACKAGES as readonly string[]).includes(name)) dependencies[name] = version;
  }
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  const child = Bun.spawn(["bun", "install"], { cwd: root, stdout: "inherit", stderr: "inherit" });
  if (await child.exited !== 0) throw new Error("bun install failed");
}

if (import.meta.main) {
  const [command, ...args] = process.argv.slice(2);
  if (command === "check") {
    const problems = checkSdkSource(JSON.parse(await readFile(manifestPath, "utf8")) as PackageJson);
    for (const problem of problems) console.error(`error: ${problem}`);
    if (problems.length) process.exit(1);
    console.log("SDK source: every @zoer/* dependency resolves through package.json overrides.");
  } else if (command === "use" && args[0] === "release" && args[1]) {
    await useRelease(args[1]);
  } else {
    console.error("Usage: bun run sdk <check | use release <version>>");
    process.exit(2);
  }
}
