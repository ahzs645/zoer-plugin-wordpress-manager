import { controlClass } from "@zoer/plugin-ui/controls";
import type { ReactNode } from "react";

export const SITE_NAME_FORM_ID = "wordpress-site-name";

/** The Name in Zoer field of Edit WordPress site. Enter saves, like the footer's Save name button (which submits this form). */
export default function SiteNameForm({ value, onChange, canSave, onSave, children }: { value: string; onChange: (value: string) => void; canSave: boolean; onSave: () => void; children?: ReactNode }) {
  return <form id={SITE_NAME_FORM_ID} onSubmit={event => { event.preventDefault(); if (canSave) onSave(); }}>
    <label className="block"><span className="mb-1.5 block text-text-primary">Name in Zoer</span><input value={value} maxLength={100} onChange={event => onChange(event.target.value)} className={controlClass()} /></label>
    {children}
  </form>;
}
