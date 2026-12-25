# Repository plugin development

WordPress Manager owns the plugin development interface. Repos owns clone/import, editing and Git. **Link site** can select a local copy of a live website; the development updater targets that local DDEV site. Production publication is a separate reviewed action.

## First cycle, including CampusManager

1. Clone/import a repository through **Repos**. For CampusManager, use `https://github.com/Over-the-Edge-Newspaper-Society/campusmanager`.
2. Open **WordPress → Plugin development** and select the repository. Builds run as **Build jobs** by default, in a small container that stops after each build, so no computer is needed. For a Terminal or Chat in the same files, open **Need a Terminal or Chat in these files? → Start development computer**. It reuses/starts an attached native computer or creates one. A repository without build jobs also gets PHP/Composer and build-on-save there.
3. Use **Inspect repository and prepare build** for an unfamiliar plugin. Review the proposed command and folder, then **Save settings and build now**. Wait for the tools and current build to succeed. CampusManager builds five nested npm packages and stages `dist/campus-manager`; its install slug is `campus-manager`.
4. **Create local WordPress site** creates a new DDEV site. **Link site** uses an existing local site/copy. Set the source folder and installed slug. Choose **Replace installed plugin** for an existing installation; saving the link alone does not replace files. Site Overview also offers **Develop a repository plugin on this site**, with that site preselected.
5. Use **Review local update → Update local site**. Check added/changed/deleted files. The complete selected plugin folder is replaced after site-side PHP syntax checks. An identical package requires no update. A newly installed plugin remains inactive until **Review plugin activation → Activate plugin**, using the existing backup and Site Health workflow.
6. After installation/replacement, open **local site → Plugins → the plugin’s Development action** to reopen its linked repository and build/update/rollback controls. Its entry displays the repository. An unlinked ordinary local plugin offers **Develop from repository**; choose a source, then **Link site**, with its existing site and plugin folder fixed. Repositories already linked elsewhere are excluded. Unlink the previous development source before choosing another.
7. Open the actual site preview/admin and exercise the plugin. For CampusManager, publish a Shortcode block containing `[unbc_calendar view="list"]` on a page.
8. Edit and save through Repos Files, Chat or Terminal. In Files, choose the running computer under **Repository file source**. For CampusManager, edit `assets/react/src/components/list-views.tsx`. Build-on-save rebuilds the package; it does not deploy it. Wait for success, make a fresh review, update, then reload the preview.
9. **Roll back code** in Development history restores the before-image while the site's current code still matches that update. Database content and saved page edits remain; activation-hook side effects are not reversed. The repository edits remain available for a subsequent update. Deactivate a newly installed plugin before rolling back to its absence.
10. Commit/push source through Repos when ready. Publish the local copy's tested plugin through the existing reviewed **Publish local changes** workflow separately.

## Installed themes and Start local Git (0.12.6)

On a local DDEV or Kubernetes site, **Plugins & themes → Themes** shows a **Development** button on each installed theme (phones and desktop; also for the parent of an active child theme). It opens the theme's linked repository, or lets you link an unlinked repository with the site and `wp-content/themes/{slug}` fixed. A repository that already develops exactly this site, kind and slug is listed and selected even when it also has links on other sites; repositories linked to other sites for anything else are left out. Theme links match only theme links: a companion plugin with the same folder name keeps its own source.

An unlinked theme also offers **Start local Git** (in the Development dialog and the row menu):

1. `POST /wordpress-manager/sites/{siteId}/theme-repository/review` with `{slug}` reads the theme: name, version, file count, size, a fingerprint and a suggested repository name. The review is shown with an editable repository name.
2. Only on **Create repository and initial commit**, `POST …/theme-repository/create` with `{slug, repositoryName, fingerprint}` copies the theme files into a new Repos repository with one initial commit, no remote, and adds its development link. The site is not changed. The answer must name the same site and theme and include `repositoryId`, `commit` and `linkId`; anything else is shown as an error.
3. The host answers HTTP 409 for every creation error, so a 409 alone does not mean "stale". Only a changed or expired review, a refused fingerprint (message or a stale/fingerprint/expired code), HTTP 412 or a bare generic `Conflict` offers **Review again**. Every other message is shown as written. "The local commit … was saved in Repos … Linking failed" means the repository and commit exist: the dialog says so, offers Repos and never offers to create it again. Other failures say to check Repos before retrying, so a half-finished create is not repeated blindly.
   "Plugin exceeds development limits." and "Unsupported plugin path." (review or create) mean the theme is outside the copy limits: at most 8 MiB and 1,000 files, and only file names Zoer accepts (no hidden files or unusual characters). Stock themes often are. The dialog explains this; nothing was copied and the site is unchanged.
4. The result shows the commit and links to the repository files, Git history (`/#/repos/{id}/log`), Commit (`…/status`) and Development for that exact link (`?site=…&tab=development&repo=…&link=…`), plus copyable chat instructions.

The review also offers **Or start it from chat**: a prompt with `@wordpress @site:…` that asks chat to call `wordpress_theme_repository_review` and, only after the repository name is confirmed, `wordpress_theme_repository_create` with the review's fingerprint. These host tools need Full access and the named `@site`; they create a private local repository with no remote and no site change.

Site Editor changes are stored in the database, not in theme files; capture them with **Site Editor changes** after linking. Commit locally in Repos; adding a remote and pushing is a separate, later choice. The two theme-repository routes are Zoer host routes under the existing `workspace:wordpress` scope; the plugin adds no permission. Until the host provides them, Start local Git reports the host's error and changes nothing.

## Extension library → Use on site (0.12.6)

**Use on site** opens Development for a saved plugin or theme; see [the library guide](extension-library.md#use-on-site). The Development page shows what was handed over, opens the existing link form filled in (site, kind, installed folder, slug) and, for a reviewed build command, offers **Fill in this build command** in Builds. Every new link is added with `POST …/development/links`, also when the repository has no links yet, so another link is never replaced; an existing link of the same site folder is opened instead. Changing an existing link sends its exact `linkId` (`PUT …/development`); only a single legacy link without an id may be changed without one. Review, update, activation, rollback and Push to live are unchanged.

## Several links and chat

A repository can link several site folders. The Development page opens the link named in the URL (`link=`), else a link of the selected site, and only then the first one; a handoff to a site the repository is not linked to yet never opens another site's link. **Chat instructions for this link** (and the prompts in Use on site and Start local Git) start with `@wordpress @site:<id> @repo:<id>`. IDs are encoded as Zoer encodes resource tokens, `encodeURIComponent(id)` with `.` as `%2E`; site and repository names are quoted as data. The instructions tell chat to:

- call `wordpress_development_status`, use only the link with the exact site, kind, slug and folder, and pass its `link_id` to `wordpress_development_review` and `wordpress_development_apply` (required when the repository has several links). If no link matches, status has no link IDs, or a tool or `link_id` is unsupported (an older Zoer), chat stops instead of falling back to another link;
- call `wordpress_development_link` only for a link that does not exist yet and only when asked. It adds a link and never changes another one; chat then reads status again for the new `link_id`;
- check `wordpress_development_build_status`, show the source commit before `wordpress_development_build`, and keep the saved Build job. That tool runs only the saved job on committed files with live updates off and takes no command;
- apply an update only after separate approval to change that site, and not activate, Push to live or touch another site;
- commit locally. Only the chat that created a repository with `wordpress_theme_repository_create` may commit to it directly; another chat submits a reviewed Commit. Pushing to a remote or publishing the source is a separate request.

## Tools and saved builds

The host prepares checksum-pinned PHP/Composer in the native computer's private runtime storage. Tools are available in Terminal, Chat exec and Scripts. The worker debounces saved edits, builds serially, logs progress with a 15-minute budget, and blocks review/apply when its current build is failed, running or stale. It excludes generated output/dependencies and watches manifest/lock changes. Starting an enabled computer or restarting the host reconciles saved settings; opening a view never starts a stopped computer automatically.

The nested npm recipe can install compatible packages into private runtime storage to avoid slow NFS dependency writes, exposing checked node_modules links in the source tree. Packages with workspace/local dependency or root lifecycle requirements retain their normal install layout. Packaging honors .distignore and preserves nested built assets. Scoped generated paths go into local .git/info/exclude, preserving maintained .gitignore and tracked distribution assets. Other layouts need an explicit command and plugin folder.

## Troubleshooting

| Situation | Next step |
| --- | --- |
| Read-only Files | Start/choose the attached computer under Repository file source. |
| Failed setup | Read its error, resolve network/download access, explicitly retry Enable PHP/Composer. |
| Failed/stale build | Read the output, fix saved source or command, save/rebuild and wait for success. |
| Missing assets | Build nested packages; link the staged plugin folder rather than an unbuilt checkout. |
| Existing plugin is not listed | Start the selected site or enter its exact installed folder name. |
| Source/site changed since review | Inspect the drift and review again. |
| Host rollout changed the workspace session | Reload/reopen before the next action. Links/settings/history remain saved. |
| Interrupted update needs attention | Inspect the site and saved recovery receipt before retrying. |
| Stopped site | Start it. Its managed database remains visible as Offline while stopped. |

Unlinking preserves code, site, repository and history. Remote production/provider sites are not development-update targets. This workflow does not automatically test the browser, push Git changes, or run repository build scripts in Git storage or the WordPress runtime.

## Host contract and maintenance

The plugin declares `workspace:native`, `workspace:wordpress` and `workspace:repositories`. Host changes must be installed before enabling a package that needs the new repository scope. The SDK's `repositoryDevelopmentClient` exposes `inventory`, `prepareComputer`, `tooling` and `configure`; the `/repository-development` version-1 contract supplies metadata-only inventory and repository-bound native computer/build services. It grants no Git credentials, publishing or arbitrary-computer access. Other plugins may select `toolchain: "existing"` and provide their own command.

WordPress link/review/apply/rollback lives under `/wordpress-manager/repositories/:id/development`. Legacy Repos development bookmarks and tooling routes remain compatibility aliases. Existing JSON configuration and worker paths retain their historical names. Review tickets expire after 15 minutes; code recoveries/history persist and belong in host backups.

Maintained implementation: `src/components/extensions/WordPressRepositoryDevelopment.tsx`, `WordPressDevelopmentPanel.tsx`, `WordPressDevelopmentTools.tsx`. The Zoer host's [full operator guide](https://github.com/ahzs645/zoer/blob/main/docs/wordpress-repository-development.md), [runtime lessons](https://github.com/ahzs645/zoer/blob/main/docs/agent-development.md) and [qualification summaries](https://github.com/ahzs645/zoer/blob/main/docs/qualification/wordpress-repository-development/README.md) are maintained in its repository. Raw runtime receipts/screenshots remain in local output. Dated image tags and fixture state are evidence, not permanent deployment configuration.

Use this repository's normal checks: `bun run typecheck`, `bun run test` (with its configured preload), `bun run build`, package validation and `bun run release`. Test host domain suites separately to avoid shared Bun mock leakage. Live verification should cover clone, tools/build, metadata-only linking, replacing an active installed plugin, failed-build refusal, saved edit/automatic rebuild, actual preview, code rollback and stopped/restarted database inventory. Use dedicated authorized fixtures; preserve unrelated sites and repository work.


## Local audit lessons

Repository imports and saved-file builds do not run the whole source test suite.
Keep write/role/HTTP regressions in an explicitly guarded disposable WordPress,
with mail captured, outbound requests blocked and owned fixtures removed. The
LeagueFlow follow-up used both native handlers and real cookie/nonce/multipart
HTTP tests; see [its reviewed source](https://github.com/ahzs645/leugueflow/pull/1).
The installed local copy was updated through its plugin's Development review,
with byte comparison and code rollback, while its real-record digest stayed equal.

Confirm the intended site timezone before changing it. League times on this
Intramurals copy mean Prince George/Vancouver local time (`America/Vancouver`).
Keep stored wall-clock values intact, format them in the site zone, and verify
calendar UTC exports separately; a summer 6:30 pm game exports as 01:30 UTC the
next day. Changing a timezone is local configuration, not a source release.

Start native browser diagnostics before navigation/actions, then read them after
testing. Playwright Chromium captured a controlled console error and page error;
empty diagnostics taken only after a page loaded do not establish an error-free
page. The inspected Clearcote runtime did not capture application console events.
Cold preparation has a bounded status handle, but Kubernetes capacity still
controls readiness. Release owned temporary browsers after a check and preserve
saved admin profiles. These host capabilities are documented in the
[Zoer audit workflow](https://github.com/ahzs645/zoer/blob/fix/leagueflow-audit-followup/docs/leagueflow-audit-workflow.md).

A disconnected GitHub provider cannot clone a private repository. Reconnect it
through Repos for future private pulls/pushes; never copy account credentials into
an agent to bypass that connection. A committed local Git bundle can be imported
by an operator into a verified empty repository while preserving history. This
operator pathway is not a dedicated local-import button in the interface.

Keep theme repairs in their own maintained repository. The Intramurals theme now
has [reviewed source and a canonical ZIP](https://github.com/ahzs645/unbc-intramurals-theme/pull/1).
Since 0.12.6 a local theme has the same Development entry as a plugin (see
*Installed themes and Start local Git* above). Physical
phone/tablet acceptance and program dates/staff details require separate input.

For new local-site development browser sessions, prefer Zoer’s Playwright Chromium
provider. Start diagnostics before navigation and verify actual screenshot pixel
dimensions against the reported viewport. Keep saved authenticated profiles on
their existing engine. CSS resize is not a physical device or WebKit/stock-Firefox
check. The Intramurals audit verified native Playwright console/page-error markers
and 390/320 menu rendering; other engines need their own workflow acceptance.

Zoer also exposes separate experimental Playwright Firefox and WebKit choices.
Native checks verified known console/page errors and public Register/menu behavior
in each engine; Firefox desktop screenshot capture remains a narrower unverified
case. CSS viewport checks do not certify the installed Firefox/Safari apps or a
physical phone. Use `chat_browser_prepare_status` with `wait_ms: 10000` for a cold
start, then release the owned temporary session and read back its absence.
Local `Never` runtime images require the deployment retention helper when node
image garbage collection is active; the Zoer runbook records that operator step.
