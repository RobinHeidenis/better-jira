import { RiLoader4Line } from "@remixicon/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSelector } from "@tanstack/react-store";
import { issueOptions } from "#/lib/api/issues";
import { checklistText, parseChecklist } from "#/lib/checklist";
import { useChecklistSync, withChanges } from "#/lib/checklist-sync";
import { store } from "#/lib/store";
import { checklistBlocks, runTransition } from "#/lib/transition";
import { Checklist } from "./checklist";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

type Block = (typeof checklistBlocks.state)[number];

const dismiss = (key: string) =>
  checklistBlocks.setState((blocks) =>
    blocks.filter((block) => block.issue.key !== key),
  );

const BlockedMove = ({ block }: { block: Block }) => {
  const queryClient = useQueryClient();
  const fieldId = useSelector(store, (state) => state.checklistField);
  const { issue: target, transition, values } = block;
  const { data: issue } = useQuery(issueOptions(target.key));
  const sync = useChecklistSync(target.key);
  const raw =
    issue && fieldId ? checklistText(issue.fields[fieldId]) : undefined;
  const text = raw ? withChanges(raw, sync) : null;
  const checklist = text ? parseChecklist(text) : null;
  // The validator reads the checklist in Jira, so wait for every tick to land.
  const saving = sync.changes.length > 0 || sync.additions.length > 0;
  const reason = block.message.replace(/^.*?\b\d{3}:\s*/, "");

  const retry = () => {
    dismiss(target.key);
    void runTransition(queryClient, target, transition, values);
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          Finish the checklist to move {target.key} to {transition.to.name}
        </DialogTitle>
        <DialogDescription>{reason}</DialogDescription>
      </DialogHeader>
      <div className="-mx-4 max-h-[60vh] overflow-y-auto px-4">
        {checklist && fieldId ? (
          <Checklist
            checklist={checklist}
            text={text ?? ""}
            issueId={target.key}
            issueKey={target.key}
            fieldId={fieldId}
            error={sync.error}
          />
        ) : (
          <p className="text-muted-foreground">
            {issue ? "This ticket has no checklist." : "Loading checklist…"}
          </p>
        )}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={() => dismiss(target.key)}>
          Cancel
        </Button>
        <Button disabled={saving} onClick={retry}>
          {saving ? (
            <>
              <RiLoader4Line className="animate-spin" />
              Saving checklist…
            </>
          ) : (
            `Move to ${transition.to.name}`
          )}
        </Button>
      </DialogFooter>
    </>
  );
};

/** Asks to finish the checklist when Jira refused a move over it. */
export const ChecklistBlockDialog = () => {
  const block = useSelector(checklistBlocks, (blocks) => blocks[0]);
  return (
    <Dialog
      open={!!block}
      onOpenChange={(open) => !open && block && dismiss(block.issue.key)}
    >
      <DialogContent className="sm:max-w-xl">
        {block ? <BlockedMove key={block.issue.key} block={block} /> : null}
      </DialogContent>
    </Dialog>
  );
};
