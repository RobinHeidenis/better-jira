import type { Attachment } from "#/lib/api/attachments";
import { AdfContext } from "./adf/adf-context";
import { AttachmentItem } from "./adf/media";

/** Every file on the issue, including ones no text embeds. */
export const Attachments = ({
  attachments,
  issueKey,
}: {
  attachments?: readonly Attachment[] | null;
  issueKey: string;
}) => {
  if (!attachments?.length) return null;
  const media = attachments.filter(
    (file) =>
      file.mimeType.startsWith("image/") || file.mimeType.startsWith("video/"),
  );
  const files = attachments.filter((file) => !media.includes(file));
  return (
    <AdfContext value={{ attachments, issueKey }}>
      <section className="mt-6 space-y-2 border-t pt-4">
        <h3 className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
          Attachments
          <span className="ml-1.5 tabular-nums">{attachments.length}</span>
        </h3>
        {media.length ? (
          <div className="flex flex-wrap gap-2">
            {media.map((file) => (
              <AttachmentItem
                key={file.id}
                attachment={file}
                display="thumbnail"
              />
            ))}
          </div>
        ) : null}
        {files.length ? (
          <div className="flex flex-wrap gap-2">
            {files.map((file) => (
              <AttachmentItem
                key={file.id}
                attachment={file}
                display="thumbnail"
              />
            ))}
          </div>
        ) : null}
      </section>
    </AdfContext>
  );
};
