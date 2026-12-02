import type { IssuesByStatusId, JiraBoardIssue } from "./api/issues";

type Status = JiraBoardIssue["fields"]["status"];

// Jira's board search lags behind a transition by a few seconds, so a reload
// right after a move can still put the card back in its old lane.
const HOLD_MS = 15_000;

const pending = new Map<string, { status: Status; until: number }>();

/** Keeps the issue shown in `status` until Jira reports it there too. */
export const holdMove = (issueKey: string, status: Status) =>
  pending.set(issueKey, { status, until: Date.now() + HOLD_MS });

export const releaseMove = (issueKey: string) => pending.delete(issueKey);

/** The status to show for an issue Jira reports in `status`. */
export const heldStatus = (issueKey: string, status: Status): Status => {
  const held = pending.get(issueKey);
  if (!held) return status;
  if (held.status.id === status.id || Date.now() > held.until) {
    pending.delete(issueKey);
    return status;
  }
  return held.status;
};

/** The board with moves Jira hasn't caught up with yet applied. */
export const withHeldMoves = (board: IssuesByStatusId): IssuesByStatusId => {
  if (!pending.size) return board;
  const next: IssuesByStatusId = {};
  for (const issues of Object.values(board)) {
    for (const issue of issues) {
      const status = heldStatus(issue.key, issue.fields.status);
      const shown =
        status === issue.fields.status
          ? issue
          : { ...issue, fields: { ...issue.fields, status } };
      next[status.id] ??= [];
      const group = next[status.id];
      // A moved card goes on top of its lane, where the move put it.
      if (shown === issue) group.push(shown);
      else group.unshift(shown);
    }
  }
  return next;
};
