import type { Browser } from "wxt/browser";

type Rule = Browser.declarativeNetRequest.Rule;

/** A Jira issue key, like PROJ-123. */
const KEY = "[A-Za-z][A-Za-z0-9_]*-[0-9]+";

export type Settings = {
  /**
   * Where a ticket opens, with `{key}` for the ticket key. Older versions
   * saved only better-jira's address, which `issueUrlTemplate` still reads.
   */
  appUrl?: string;
  /** The site's subdomain, like "yourcompany". */
  site?: string | null;
  enabled?: boolean;
};

export const SETTINGS_KEYS: (keyof Settings)[] = ["appUrl", "site", "enabled"];

export const KEY_PLACEHOLDER = "{key}";

const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The address to open tickets at, with `{key}` where the key goes, or null if
 * unusable. An address without `{key}` is taken as better-jira's own, whose
 * tickets live at `/issue/<key>`.
 */
export const issueUrlTemplate = (value: string) => {
  let template = value.trim();
  if (!template.includes(KEY_PLACEHOLDER)) {
    template = `${template.replace(/\/+$/, "")}/issue/${KEY_PLACEHOLDER}`;
  }
  // Backslashes would read as capture groups in the redirect rule.
  if (template.includes("\\")) return null;
  try {
    // Checked on a filled-in copy, since URL would percent-encode the braces.
    const url = new URL(template.replaceAll(KEY_PLACEHOLDER, "ABC-1"));
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return template;
  } catch {
    return null;
  }
};

/** A ticket's address in the configured app. */
export const issueUrl = (template: string, key: string) =>
  template.replaceAll(KEY_PLACEHOLDER, key);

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
export const buildRules = (template: string, site?: string | null): Rule[] => {
  const host = site ? escapeRegex(site) : "[a-z0-9-]+";
  const origin = `^https://${host}\\.atlassian\\.net`;
  // Matched by host only; rules can't tell ports apart.
  const appHost = new URL(issueUrl(template, "ABC-1")).hostname;
  const redirect = (id: number, regexFilter: string): Rule => ({
    id,
    priority: 1,
    action: {
      type: "redirect",
      redirect: { regexSubstitution: issueUrl(template, "\\1") },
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
