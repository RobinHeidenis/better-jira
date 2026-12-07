import type { ChildIssue } from "#/lib/api/search";
import { initials } from "#/lib/utils";
import { ChecklistProgress } from "./checklist";
import { useStatusTone } from "./related-issues";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Link } from "./ui/link";
import { SharedTooltipTrigger } from "./ui/tooltip";

export const childProgress = (children: ChildIssue[]) => {
  const category = (child: ChildIssue) =>
    child.fields.status.statusCategory?.name;
  return {
    done: children.filter((child) => category(child) === "Done").length,
    inProgress: children.filter((child) => category(child) === "In Progress")
      .length,
    total: children.length,
  };
};

/** The work items under an epic, with how far along they are. */
export const ChildIssues = ({ items }: { items: ChildIssue[] }) => {
  const tone = useStatusTone();
  const { done, inProgress, total } = childProgress(items);

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <p className="flex justify-between font-medium tabular-nums">
          <span>
            {done} of {total} done
          </span>
          {inProgress ? (
            <span className="font-normal text-sky-500">
              {inProgress} in progress
            </span>
          ) : null}
        </p>
        <ChecklistProgress done={done} partial={inProgress} total={total} />
      </div>
      <ul className="divide-y">
        {items.map((child) => {
          const { status, issuetype, assignee } = child.fields;
          return (
            <li key={child.id} className="flex items-center gap-3 py-2">
              <SharedTooltipTrigger
                content={status.name}
                aria-label={status.name}
                render={<span />}
                className="flex shrink-0"
              >
                <span className={`size-2 rounded-full ${tone(status)}`} />
              </SharedTooltipTrigger>
              {issuetype?.iconUrl ? (
                <img
                  src={issuetype.iconUrl}
                  alt={issuetype.name}
                  title={issuetype.name}
                  className="size-4 shrink-0"
                />
              ) : null}
              <Link
                to="/issue/$issueId"
                params={{ issueId: child.key }}
                underlined={false}
                className="min-w-0 flex-1 truncate"
              >
                <span className="font-medium">{child.key}</span>{" "}
                {child.fields.summary}
              </Link>
              <span className="shrink-0 text-muted-foreground">
                {status.name}
              </span>
              {assignee ? (
                <Avatar size="sm" rounded={false} title={assignee.displayName}>
                  <AvatarImage
                    src={assignee.avatarUrls["48x48"] ?? undefined}
                    alt={assignee.displayName}
                  />
                  <AvatarFallback>
                    {initials(assignee.displayName)}
                  </AvatarFallback>
                </Avatar>
              ) : (
                <span className="size-6 shrink-0" />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
