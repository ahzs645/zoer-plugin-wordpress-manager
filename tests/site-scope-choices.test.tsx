import { expect, test } from "bun:test";
import { isValidElement } from "react";
import { siteScopeChoices } from "../src/components/extensions/siteScopeChoices";

// Phones show the "Show sites" filter icon-only beside the site picker, so every choice needs an icon
// and a full label for the dropdown list and assistive tech (it was previously cut to "All" / "Local").
test("site scope choices keep full labels and an icon for every option", () => {
  const choices = siteScopeChoices([{ id: "h1", name: "Hostinger · Very long account name for a narrow phone" }]);
  expect(choices.map(({ value, label }) => ({ value, label }))).toEqual([
    { value: "all", label: "All sites" },
    { value: "local", label: "Local only" },
    { value: "account:h1", label: "Hostinger · Very long account name for a narrow phone" },
  ]);
  for (const choice of choices) expect(isValidElement(choice.icon)).toBe(true);
  expect(siteScopeChoices([]).map(choice => choice.value)).toEqual(["all", "local"]);
});
