import { RiCloseLine, RiLinkM } from "@remixicon/react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useSelector } from "@tanstack/react-store";
import { useEffect } from "react";
import { z } from "zod";
import { Adf } from "#/components/adf/adf";
import { Attachments } from "#/components/attachments";
import { Checklist } from "#/components/checklist";
import { ChildIssues, childProgress } from "#/components/child-issues";
import { Comments } from "#/components/comments";
import { ErrorState } from "#/components/error-state";
import { History } from "#/components/history";
import { IssueKeyboard } from "#/components/issue-keyboard";
import { IssueSidebar } from "#/components/issue-sidebar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "#/components/ui/breadcrumb";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardTitle } from "#/components/ui/card";
import { Copyable } from "#/components/ui/copyable";
import { Link } from "#/components/ui/link";
import { Spinner } from "#/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { commentsOptions } from "#/lib/api/comments";
import { issueOptions } from "#/lib/api/issues";
import { childIssuesOptions } from "#/lib/api/search";
import { checklistText, parseChecklist } from "#/lib/checklist";
import { useChecklistSync, withChanges } from "#/lib/checklist-sync";
import { jiraIssueUrl } from "#/lib/jira-url";
import { store } from "#/lib/store";
import { isPopupOpen } from "#/lib/utils";

const searchSchema = z.object({
  tab: z
    .enum(["description", "children", "checklist", "comments", "history"])
    .optional()
    .catch(undefined),
});

// Jira answers 404 both for a ticket that doesn't exist and for one the user
// can't see, and the proxy keeps the status in the message.
const isNotFound = (error: Error) => /failed: 404\b/.test(error.message);

export const Route = createFileRoute("/issue/$issueId")({
  validateSearch: searchSchema,
  // The settings store is browser-only, so the server would always redirect.
  ssr: false,
  beforeLoad: () => {
    if (!store.state.apiToken) throw redirect({ to: "/setup/account" });
  },
  component: RouteComponent,
});

function RouteComponent() {
  const { issueId } = Route.useParams();
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: issue, error, refetch } = useQuery(issueOptions(issueId));
  // Loaded up front so the tab can show its count.
  const { data: comments } = useQuery({
    ...commentsOptions(issue?.key ?? ""),
    enabled: !!issue,
  });
  const { data: children } = useQuery({
    ...childIssuesOptions(issue?.key ?? ""),
    enabled: (issue?.fields.issuetype.hierarchyLevel ?? 0) > 0,
  });
  const hasChildren = !!children?.length;
  const baseUrl = useSelector(store, (state) => state.baseUrl);
  const checklistField = useSelector(store, (state) => state.checklistField);
  const checklistSync = useChecklistSync(issue?.key);
  const rawChecklist =
    issue && checklistField
      ? checklistText(issue.fields[checklistField])
      : null;
  const shownChecklist = rawChecklist
    ? withChanges(rawChecklist, checklistSync)
    : null;
  const checklist = shownChecklist ? parseChecklist(shownChecklist) : null;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      // Esc belongs to an open dialog (the image viewer) or a text field first.
      if (isPopupOpen()) return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, [contenteditable=true]")
      ) {
        return;
      }
      navigate({ to: "/" });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

  const description = issue?.fields.description ? (
    <Adf
      content={issue.fields.description.content}
      attachments={issue.fields.attachment}
      issueKey={issue.key}
    />
  ) : (
    <p className="text-muted-foreground">No description</p>
  );
  return (
    <div className="h-screen w-full flex justify-center">
      {issue ? (
        <Card className="w-7xl my-8 overflow-x-auto overflow-y-scroll pt-0">
          <IssueKeyboard
            issueKey={issue.key}
            hasChecklist={!!checklist}
            hasChildren={hasChildren}
          />
          <CardContent>
            <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-card pt-[var(--card-spacing)] pb-2">
              <Breadcrumb>
                <BreadcrumbList>
                  <BreadcrumbItem>
                    <BreadcrumbLink
                      render={
                        <Link to="/" underlined={false}>
                          Board
                        </Link>
                      }
                    />
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                  {issue.fields.parent?.key ? (
                    <>
                      <BreadcrumbItem>
                        <BreadcrumbLink
                          render={
                            <Link
                              to="/issue/$issueId"
                              params={{ issueId: issue.fields.parent.id }}
                              underlined={false}
                            >
                              {issue.fields.parent.key}
                            </Link>
                          }
                        />
                      </BreadcrumbItem>
                      <BreadcrumbSeparator />
                    </>
                  ) : null}
                  <BreadcrumbItem>
                    <BreadcrumbPage>{issue.key}</BreadcrumbPage>
                    {baseUrl ? (
                      <Copyable
                        value={jiraIssueUrl(baseUrl, issue.key)}
                        icon={RiLinkM}
                        tooltip="Copy link to ticket"
                        className="text-muted-foreground hover:text-foreground"
                      />
                    ) : null}
                  </BreadcrumbItem>
                </BreadcrumbList>
              </Breadcrumb>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Back to the board (Esc)"
                title="Back to the board (Esc)"
                nativeButton={false}
                render={<Link to="/" underlined={false} />}
              >
                <RiCloseLine />
              </Button>
            </div>
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_calc(20rem+1.5rem+1px)]">
              <div className="min-w-0">
                <CardTitle className="text-lg">
                  {issue.fields.summary}
                </CardTitle>
                <Tabs
                  value={
                    (tab === "checklist" && !checklist) ||
                    (tab === "children" && !hasChildren)
                      ? "description"
                      : (tab ?? "description")
                  }
                  onValueChange={(value) =>
                    navigate({
                      search: {
                        tab:
                          value === "children" ||
                          value === "checklist" ||
                          value === "comments" ||
                          value === "history"
                            ? value
                            : undefined,
                      },
                    })
                  }
                  className="mt-4"
                >
                  <TabsList variant="line">
                    <TabsTrigger value="description">Description</TabsTrigger>
                    {children && hasChildren ? (
                      <TabsTrigger value="children">
                        Child work items
                        <span className="bg-muted px-1 tabular-nums text-muted-foreground">
                          {childProgress(children).done}/{children.length}
                        </span>
                      </TabsTrigger>
                    ) : null}
                    {checklist ? (
                      <TabsTrigger value="checklist">
                        Checklist
                        <span className="bg-muted px-1 tabular-nums text-muted-foreground">
                          {checklist.done}/{checklist.total}
                        </span>
                      </TabsTrigger>
                    ) : null}
                    <TabsTrigger value="comments">
                      Comments
                      {comments?.total ? (
                        <span className="bg-muted px-1 tabular-nums text-muted-foreground">
                          {comments.total}
                        </span>
                      ) : null}
                    </TabsTrigger>
                    <TabsTrigger value="history">History</TabsTrigger>
                  </TabsList>
                  <TabsContent value="description" className="mt-2 w-full">
                    {description}
                    <Attachments
                      attachments={issue.fields.attachment}
                      issueKey={issue.key}
                    />
                  </TabsContent>
                  {children && hasChildren ? (
                    <TabsContent value="children" className="mt-2">
                      <ChildIssues items={children} />
                    </TabsContent>
                  ) : null}
                  {checklist && checklistField ? (
                    <TabsContent value="checklist" className="mt-2">
                      <Checklist
                        checklist={checklist}
                        text={shownChecklist ?? ""}
                        issueId={issueId}
                        issueKey={issue.key}
                        fieldId={checklistField}
                        error={checklistSync.error}
                      />
                    </TabsContent>
                  ) : null}
                  <TabsContent value="comments" className="mt-2">
                    <Comments
                      issueKey={issue.key}
                      attachments={issue.fields.attachment}
                    />
                  </TabsContent>
                  <TabsContent value="history" className="mt-2">
                    <History issueKey={issue.key} />
                  </TabsContent>
                </Tabs>
              </div>
              <div className="self-start border-t pt-6 lg:sticky lg:top-13 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6 lg:max-h-[calc(100vh-9rem)] lg:overflow-x-hidden lg:overflow-y-auto">
                <IssueSidebar issue={issue} />
              </div>
            </div>
          </CardContent>
        </Card>
      ) : error ? (
        <div className="my-8 w-full max-w-xl space-y-3">
          <ErrorState
            title={
              isNotFound(error)
                ? `${issueId} doesn't exist, or you can't see it`
                : `Couldn't load ${issueId}`
            }
            error={isNotFound(error) ? null : error}
            onRetry={isNotFound(error) ? undefined : () => refetch()}
          />
          <Link to="/">Back to the board</Link>
        </div>
      ) : (
        <Spinner />
      )}
    </div>
  );
}
