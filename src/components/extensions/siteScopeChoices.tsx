import { Cloud, Laptop, ListFilter } from "lucide-react";
import type { ReactNode } from "react";
import type { SiteScope } from "./wordpressSiteAccounts";

export interface SiteScopeChoice { value: SiteScope; label: string; icon: ReactNode }

/** The "Show sites" filter: full labels everywhere, and an icon for each so phones can show it icon-only beside the site picker. */
export function siteScopeChoices(accounts: readonly { id: string; name: string }[]): SiteScopeChoice[] {
  const icon = "h-4 w-4";
  return [
    { value: "all", label: "All sites", icon: <ListFilter className={icon} aria-hidden="true" /> },
    { value: "local", label: "Local only", icon: <Laptop className={icon} aria-hidden="true" /> },
    ...accounts.map(account => ({ value: `account:${account.id}` as const, label: account.name, icon: <Cloud className={icon} aria-hidden="true" /> })),
  ];
}
