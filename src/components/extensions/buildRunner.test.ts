import { expect, test } from "bun:test";
import { initialRunner } from "./buildRunner";

test("a repository without build settings starts on build jobs", () => {
  expect(initialRunner(undefined)).toBe("job");
  expect(initialRunner({ settings: null })).toBe("job");
  expect(initialRunner({ settings: null, buildJobsAvailable: true })).toBe("job");
});

test("a server without the build runner image starts on a development computer", () => {
  expect(initialRunner({ settings: null, buildJobsAvailable: false })).toBe("computer");
});

test("a saved choice is kept, including settings from before build jobs existed", () => {
  expect(initialRunner({ settings: {}, buildJobsAvailable: true })).toBe("computer");
  expect(initialRunner({ settings: { runner: "computer" }, buildJobsAvailable: true })).toBe("computer");
  expect(initialRunner({ settings: { runner: "job" }, buildJobsAvailable: false })).toBe("job");
});
