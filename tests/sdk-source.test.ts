import { expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { SDK_PACKAGES, checkSdkSource, releaseUrl } from "../scripts/sdk-source";

const overrides = (version: string) => Object.fromEntries(SDK_PACKAGES.map(name => [name, releaseUrl(name, version)]));

test("the committed package.json resolves every @zoer/* package through one SDK release", async () => {
  const manifest = JSON.parse(await readFile(resolve(import.meta.dir, "../package.json"), "utf8"));
  expect(checkSdkSource(manifest)).toEqual([]);
});

test("SDK source check rejects local copies, mixed versions and unpinned dependencies", () => {
  expect(releaseUrl("@zoer/plugin-ui", "0.3.0")).toBe("https://github.com/ahzs645/zoer-plugins/releases/download/sdk-v0.3.0/zoer-plugin-ui-0.3.0.tgz");
  expect(checkSdkSource({ overrides: overrides("0.3.0"), dependencies: { "@zoer/api-types": "0.3.0" } })).toEqual([]);
  expect(checkSdkSource({ overrides: { ...overrides("0.3.0"), "@zoer/api-types": "file:packages/api-types" } })).toEqual(["@zoer/api-types: override file:packages/api-types must be an sdk-v<version> release URL"]);
  expect(checkSdkSource({ overrides: { ...overrides("0.3.0"), "@zoer/plugin-ui": releaseUrl("@zoer/plugin-ui", "0.2.1") } })).toEqual(["SDK overrides mix versions: 0.3.0, 0.2.1"]);
  expect(checkSdkSource({ overrides: overrides("0.3.0"), devDependencies: { "@zoer/plugin-cli": "latest", "@zoer/other": "0.3.0" } })).toEqual([
    "devDependencies: @zoer/plugin-cli@latest must name the overridden SDK version (0.3.0)",
    "devDependencies: @zoer/other is not an SDK package",
  ]);
});
