import { expect, test } from "bun:test";
import type { FormEvent, ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SiteNameForm, { SITE_NAME_FORM_ID } from "../src/components/extensions/SiteNameForm";

// Edit WordPress site kept its Name in Zoer input outside any form, so pressing Enter after typing a
// new name did nothing; only clicking Save name saved it. The field is now a form the footer button submits.
test("Name in Zoer is a form, so Enter saves the name like Save name", () => {
  const markup = renderToStaticMarkup(<SiteNameForm value="Cedar Lane Bakery" onChange={() => {}} canSave onSave={() => {}} />);
  expect(markup).toMatch(new RegExp(`^<form id="${SITE_NAME_FORM_ID}"><label[^>]*>.*Name in Zoer.*<input[^>]*value="Cedar Lane Bakery"[^>]*/></label></form>$`));

  const submit = (canSave: boolean) => {
    let saved = 0, prevented = false;
    const form = SiteNameForm({ value: "Cedar Lane Bakery", onChange: () => {}, canSave, onSave: () => { saved++; } }) as ReactElement<{ onSubmit: (event: FormEvent) => void }>;
    form.props.onSubmit({ preventDefault: () => { prevented = true; } } as FormEvent);
    return { saved, prevented };
  };
  expect(submit(true)).toEqual({ saved: 1, prevented: true });
  // An invalid name (or a save already running) keeps the page from reloading and saves nothing.
  expect(submit(false)).toEqual({ saved: 0, prevented: true });
});
