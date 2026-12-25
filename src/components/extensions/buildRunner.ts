/** "job": builds run in a short-lived build container, without a development computer. */
export type Runner = "computer" | "job";
/**
 * Where the build settings start. A saved choice is kept (settings saved before build jobs existed
 * have no runner and build on their computer). A repository without build settings starts on build
 * jobs, unless this server cannot run them.
 */
export function initialRunner(tooling?: { settings: null | { runner?: Runner }; buildJobsAvailable?: boolean }): Runner {
  if (tooling?.settings) return tooling.settings.runner ?? "computer";
  return tooling?.buildJobsAvailable === false ? "computer" : "job";
}
