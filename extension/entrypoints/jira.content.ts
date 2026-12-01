import { browser } from "wxt/browser";
import { defineContentScript } from "wxt/utils/define-content-script";
import {
  issueUrl,
  issueUrlTemplate,
  SETTINGS_KEYS,
  type Settings,
  ticketKey,
} from "../lib/rules";

const STYLE = `
  a {
    position: fixed;
    right: 16px;
    bottom: 16px;
    z-index: 2147483647;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 999px;
    background: #18181b;
    color: #fafafa;
    font: 500 13px/1.4 system-ui, sans-serif;
    text-decoration: none;
    box-shadow: 0 2px 8px rgb(0 0 0 / 0.25);
  }
  a:hover { background: #27272a; }
  a[hidden] { display: none; }
`;

/** A button on Jira's ticket pages that opens the ticket in better-jira. */
export default defineContentScript({
  matches: ["https://*.atlassian.net/*"],
  async main(ctx) {
    const host = document.createElement("better-jira-button");
    const shadow = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = STYLE;
    const link = document.createElement("a");
    link.textContent = "Open in better-jira";
    link.hidden = true;
    shadow.append(style, link);
    document.documentElement.append(host);
    ctx.onInvalidated(() => host.remove());

    let settings: Settings = {};
    const update = () => {
      const key = ticketKey(location.href, settings.site);
      const template = settings.appUrl && issueUrlTemplate(settings.appUrl);
      link.hidden = !(key && template);
      if (key && template) link.href = issueUrl(template, key);
    };
    const load = async () => {
      settings = await browser.storage.sync.get<Settings>(SETTINGS_KEYS);
      update();
    };

    // Jira is a single-page app, so moving between tickets changes the URL
    // without loading a page.
    ctx.addEventListener(window, "wxt:locationchange", update);
    browser.storage.onChanged.addListener(() => void load());
    await load();
  },
});
