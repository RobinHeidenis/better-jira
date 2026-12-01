# better-jira

A faster front end for Jira Cloud boards and tickets, with GitLab merge requests next to the work they belong to. It works against any Jira Cloud site.

## What it does

- **Board.** Every column of a board on one screen. Only the cards you can see are rendered, so boards with hundreds of tickets stay quick.
- **Filters and search.** Filter by user, by fix version, or with "Mine" for tickets assigned to you or developed by you. Cmd/Ctrl+F searches every ticket on the board, including off-screen ones, and Enter jumps between matches.
- **Code review ordering.** Pick a code review column in settings, and it lists reviews waiting on you first, then your own work, then tickets you reported.
- **Ticket view.** The full description, including tables, code blocks, Mermaid diagrams, images and videos. A sidebar has status, people, parent, subtasks and linked tickets. Assignee, developer, priority, story points, fix versions, components and labels can be edited there with a click, and assignee and developer also from the chips on a card. A history tab lists who changed what, with checklist ticks shown per item.
- **Bulk actions.** Cmd/Ctrl-click cards (Shift-click for a range in a column) and move them, or set their assignee or developer, from the bar at the bottom. Dragging one of them onto a lane moves them all.
- **My work.** Your open tickets (as assignee or developer) grouped by status, work under way first, plus the tickets with merge requests waiting for your review and your own open merge requests.
- **Standup.** What you did since the previous working day: tickets whose merge requests you reviewed (approved or commented on), tickets you put on review, tickets whose merge requests got merged, plus what you're still working on and your To Do tickets with a start date.
- **Checklists.** If your site uses Issue Checklist Pro, the checklist shows in its own tab, grouped, with progress. Custom statuses like "done by dev" are shown separately from done. Click a box to tick it off, "Add item" at the end of a group adds a new one, "Check all" ticks off everything left, or use the menu next to an item to pick another status. Issue Checklist Pro has no API for its statuses, so add yours as chips in settings (they start with the app's defaults: Open, In Progress, Done and Skipped); statuses a checklist already uses are offered as well. The change is saved to Jira, and Issue Checklist Pro picks it up.
- **Moving tickets.** Change a ticket's status from the sidebar, from the button on a card, with `s` on the board, or by dragging a card to another column. Transitions with a form in Jira open the same form here, and per lane you can choose which fields it asks for and set defaults, or skip the form entirely. An assignee shortlist in settings keeps the people picker to the people you actually assign.
- **Merge requests.** A popover on each card and a list in the sidebar show the merge requests that name the ticket or its subtasks, with pipeline status, approvals and conflicts.

## Running it

You need Node and pnpm.

```sh
pnpm install
pnpm dev
```

It runs at http://localhost:3001. The first visit walks you through setup.

1. **Account.** Your Jira Cloud URL (`https://yourcompany.atlassian.net`), your Atlassian email and an API token. Create the token at https://id.atlassian.com/manage-profile/security/api-tokens.
2. **Board.** The board to show, which columns to hide, and optionally the custom fields your site uses for the developer, story points, the checklist and the start date.
3. **GitLab** (optional). A personal access token with the `read_api` and `read_user` scopes, created at https://gitlab.com/-/user_settings/personal_access_tokens, and the projects to search for merge requests.

Everything except the account can be changed later in settings, behind the gear on the board.

## Hosting with Docker

The repo has a `Dockerfile` and a `compose.yaml`. The image builds the app and runs it on Node, listening on port 3000.

```sh
docker compose up -d --build
```

On Komodo, create a Stack from this repo. It picks up `compose.yaml`, builds the image on your server and keeps it running. Change the left side of `"3000:3000"` to publish it on another port.

GitHub Actions also builds the image on every push to `main` and publishes it to the GitHub Container Registry as `ghcr.io/<owner>/<repo>:latest`, for both amd64 and arm64. A `v1.2.3` tag adds `1.2.3` and `1.2`, and every build gets a `sha-…` tag you can pin or roll back to. To run the published image instead of building on your server, replace `build: .` in `compose.yaml` with that image name. If the repo is private, the package is too, so log your server in to `ghcr.io` with a token that has `read:packages`.

Put it behind your reverse proxy with HTTPS. Your tokens travel from the browser to this server on every Jira request, so plain HTTP on a network you don't control would expose them. The server only forwards to `*.atlassian.net` with the caller's own token, but it's still best kept on a private network or behind your proxy's login.

## Opening Jira links in better-jira

The `extension/` folder holds a small browser extension for Firefox and Chrome (and Arc, Edge and Brave), built with [WXT](https://wxt.dev). With it, Jira ticket links (`…atlassian.net/browse/KEY` and board links with `?selectedIssue=KEY`) open in better-jira instead, whether you click them in Slack, an email or another tab. better-jira's own "Open in Jira" links still go to Jira, and so do links you click inside Jira. On a ticket in Jira, an "Open in better-jira" button in the bottom-right corner takes you back. Copied ticket links stay plain Jira links. Only ticket links are redirected; dashboards, filters and Confluence open in Jira as usual.

Build it with `pnpm --filter better-jira-links build`, which writes `extension/.output/firefox-mv3` and `extension/.output/chrome-mv3`. On first install a settings page opens: enter where tickets should open, with `{key}` where the ticket key goes (`http://localhost:3001/issue/{key}`, or something like `https://example.com/?issueId={key}` for another app), and optionally limit it to your Jira site. Just better-jira's address works too. Click the extension's icon to get back to it.

**Firefox.** Release Firefox only keeps signed extensions, so pick one:

- **To try it:** open `about:debugging#/runtime/this-firefox`, click "Load Temporary Add-on…" and pick `extension/.output/firefox-mv3/manifest.json`. It stays until Firefox restarts.
- **To keep it:** run `pnpm --filter better-jira-links zip`, upload the Firefox zip from `extension/.output/` at [addons.mozilla.org/developers](https://addons.mozilla.org/developers/addon/submit/distribution) and choose "On your own". Mozilla signs it without listing it publicly, usually within minutes. Install the signed `.xpi` you get back.
- **Firefox Developer Edition or Nightly:** set `xpinstall.signatures.required` to `false` in `about:config`, then install the zip from the add-ons page with "Install Add-on From File…".

If the settings page says it can't see Jira pages, click "Allow access to Jira".

**Chrome and friends.** Open `chrome://extensions`, turn on developer mode, click "Load unpacked" and pick `extension/.output/chrome-mv3`.

**Working on it.** `pnpm --filter better-jira-links dev` opens Firefox with the extension loaded and reloads it as you edit (`dev:chrome` for Chrome).

## Where your credentials go

Your Jira and GitLab tokens stay in your browser's local storage. GitLab is called straight from the browser. Jira calls go through this app's own server, because Atlassian's REST API sends no CORS headers. That server only forwards requests to `*.atlassian.net` and stores nothing.

## Keyboard shortcuts

Anywhere, `Cmd/Ctrl+K` finds any ticket you can see in Jira, not just the ones on the board. Search by key, by number alone (for the board's project) or by text. With nothing typed, it lists the tickets you viewed most recently.

On the board:

| Key            | Action                                  |
| -------------- | --------------------------------------- |
| `j` / `k`      | Next or previous card in the column     |
| `h` / `l`      | Previous or next column                 |
| `Enter` or `o` | Open the selected card                  |
| `s`            | Change the selected card's status       |
| `a` / `d`      | Change the selected card's assignee or developer |
| `/`            | Search the board                        |
| `Cmd/Ctrl+F`   | Search the board (press again for the browser's own find) |
| `Cmd/Ctrl`-click, `Shift`-click | Select cards for a bulk action, or a range in a column |
| `Esc`          | Clear the selection                     |

On a ticket:

| Key           | Action                                   |
| ------------- | ---------------------------------------- |
| `s`           | Change the status                        |
| `a` / `d`     | Change the assignee or developer         |
| `p`           | Change the priority                      |
| `l` / `v`     | Edit the labels or fix versions          |
| `c`           | Write a comment                          |
| `1`–`4`       | Description, checklist, comments and history tabs |
| `e`           | Open the ticket in Jira                  |
| `y`           | Copy the link to the ticket              |
| `Esc`         | Back to the board                        |

## Scripts

| Script                 | What it does                         |
| ---------------------- | ------------------------------------ |
| `pnpm dev`             | Start the dev server on port 3001    |
| `pnpm build`           | Build for production                 |
| `pnpm preview`         | Serve the production build           |
| `pnpm typecheck`       | Type-check with `tsc`                |
| `pnpm check`           | Lint and check formatting with Biome |
| `pnpm lint`            | Lint only                            |
| `pnpm format`          | Check formatting only                |
| `pnpm generate-routes` | Regenerate `src/routeTree.gen.ts`    |

If you're working on the code, read [AGENTS.md](AGENTS.md) first. It covers the architecture and the project's rules.

## Licence

MIT, see [LICENSE](LICENSE).
