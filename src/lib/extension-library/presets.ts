import { gitKey } from "../wordpress-stack/stack";
import type { LibraryEntry } from "./library";

/**
 * Built-in library presets: a normal library entry plus the install folder and build settings it
 * needs. Build settings are shown for review and copied into the Builds form only when the user
 * chooses to; nothing here runs, and manifests never carry build commands.
 */
export interface LibraryPreset {
  id: string;
  entry: LibraryEntry;
  /** Repository folder that becomes wp-content/{kind}s/{slug}: the built output, not the source. */
  installFolder: string;
  build: { command: string; directory: string; note: string };
  afterActivation: { title: string; steps: string[] };
}

export const BRANDKIT_DOWNLOADS: LibraryPreset = {
  id: "brandkit-downloads",
  entry: {
    kind: "plugin", name: "Brand kit downloads", slug: "brandkit-downloads",
    repositoryUrl: "https://github.com/ahzs645/brandkit", ref: "main", path: "wordpress/brandkit-downloads",
    description: "WordPress plugin with a Brand kit download block. Source in wordpress/brandkit-downloads; build it from the repository root and install dist/wordpress/brandkit-downloads.",
  },
  installFolder: "dist/wordpress/brandkit-downloads",
  build: {
    command: "npm ci && npm run build:wordpress", directory: ".",
    note: "Installs the locked npm dependencies, then runs npm run build:wordpress from the repository root. The build writes the installable plugin to dist/wordpress/brandkit-downloads; the raw source folder and the release ZIP are not installed.",
  },
  afterActivation: {
    title: "Import a kit, then add the Brand kit download block to a page",
    steps: [
      "Import a kit first: in WordPress admin on the local site, open Media → Brand kits, import a kit and select the files to offer. Importing needs PHP's ZIP extension on the site.",
      "Go to Pages, edit a page or choose Add New Page, then choose the + block inserter, search for “Brand kit download” and insert the block.",
      "In the block settings, select the kit and the file to download, then Preview the page and Save draft or Publish.",
    ],
  },
};

export const LIBRARY_PRESETS: readonly LibraryPreset[] = [BRANDKIT_DOWNLOADS];

/** The preset an entry was saved from: same kind, repository, ref, source folder and slug. */
export function presetFor(entry: Pick<LibraryEntry, "kind" | "repositoryUrl" | "ref" | "path" | "slug">): LibraryPreset | null {
  return LIBRARY_PRESETS.find(preset => preset.entry.kind === entry.kind && gitKey(preset.entry.repositoryUrl) === gitKey(entry.repositoryUrl)
    && preset.entry.ref === entry.ref && preset.entry.path === entry.path && preset.entry.slug === entry.slug) ?? null;
}
