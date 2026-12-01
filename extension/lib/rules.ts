import type { Browser } from "wxt/browser";

type Rule = Browser.declarativeNetRequest.Rule;

/** A Jira issue key, like PROJ-123. */
const KEY = "[A-Za-z][A-Za-z0-9_]*-[0-9]+";

export type Settings = {
  appUrl?: string;
  /** The site's subdomain, like "yourcompany". */
  site?: string | null;
  enabled?: boolean;
};

export const SETTINGS_KEYS: (keyof Settings)[] = ["appUrl", "site", "enabled"];

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** better-jira's address without a trailing slash, or null if unusable. */
export const normalizeAppUrl = (value: string) => {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.href.replace(/\/+$/, "");
  } catch {
    return null;
  }
};

/**
 * "yourcompany" from "yourcompany.atlassian.net" or a full URL; null when
 * empty, undefined when it isn't an Atlassian site.
 */
export const normalizeSite = (value: string) => {
  const host = value
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
  if (!host) return null;
  const match = /^([a-z0-9-]+)(\.atlassian\.net)?$/.exec(host);
  return match ? match[1] : undefined;
};

/** The ticket a Jira page shows, if any, on the given site (or any). */
export const ticketKey = (url: string, site?: string | null) => {
  const { hostname, pathname, searchParams } = new URL(url);
  if (site && hostname !== `${site}.atlassian.net`) return null;
  const key =
    new RegExp(`^/browse/(${KEY})`).exec(pathname)?.[1] ??
    searchParams.get("selectedIssue");
  return key && new RegExp(`^${KEY}$`).test(key) ? key.toUpperCase() : null;
};

/**
 * Redirect rules for ticket links opened from anywhere but better-jira or
 * Jira itself, so "Open in Jira" links and clicks inside Jira stay in Jira. Only top-level navigations
 * are touched, so Jira's own requests and embeds keep working.
 */
export const buildRules = (appUrl: string, site?: string | null): Rule[] => {
  const host = site ? escapeRegex(site) : "[a-z0-9-]+";
  const origin = `^https://${host}\\.atlassian\\.net`;
  // Matched by host only; rules can't tell ports apart.
  const appHost = new URL(appUrl).hostname;
  const redirect = (id: number, regexFilter: string): Rule => ({
    id,
    priority: 1,
    action: {
      type: "redirect",
      redirect: { regexSubstitution: `${appUrl}/issue/\\1` },
    },
    condition: {
      regexFilter,
      resourceTypes: ["main_frame"],
      // Also covers every *.atlassian.net site.
      excludedInitiatorDomains: [appHost, "atlassian.net"],
    },
  });
  return [
    redirect(1, `${origin}/browse/(${KEY})`),
    redirect(2, `${origin}/.*[?&]selectedIssue=(${KEY})`),
  ];
};
