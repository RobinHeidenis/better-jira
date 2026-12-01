export type DiffPart = { kind: "same" | "added" | "removed"; text: string };

/** A longest-common-subsequence diff of two token lists. */
const diffTokens = (before: string[], after: string[]): DiffPart[] => {
  // Shared ends are cut first; most edits touch a small part of the text.
  let start = 0;
  while (
    start < before.length &&
    start < after.length &&
    before[start] === after[start]
  ) {
    start++;
  }
  let end = 0;
  while (
    end < before.length - start &&
    end < after.length - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  ) {
    end++;
  }
  const a = before.slice(start, before.length - end);
  const b = after.slice(start, after.length - end);

  const lengths = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lengths[i][j] =
        a[i] === b[j]
          ? lengths[i + 1][j + 1] + 1
          : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }

  const parts: DiffPart[] = before
    .slice(0, start)
    .map((text) => ({ kind: "same", text }));
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      parts.push({ kind: "same", text: a[i++] });
      j++;
    } else if (
      i < a.length &&
      (j === b.length || lengths[i + 1][j] >= lengths[i][j + 1])
    ) {
      parts.push({ kind: "removed", text: a[i++] });
    } else {
      parts.push({ kind: "added", text: b[j++] });
    }
  }
  for (const text of before.slice(before.length - end)) {
    parts.push({ kind: "same", text });
  }
  return parts;
};

export type DiffLine =
  | { kind: "same" | "added" | "removed"; text: string }
  /** A line edited in place, diffed word by word. */
  | { kind: "changed"; parts: DiffPart[] };

const words = (line: string) => line.match(/\s+|[^\s]+/g) ?? [];

// Below this share of unchanged text, a word diff reads worse than the old
// and new line one under the other.
const MIN_SIMILARITY = 0.4;

const similarity = (parts: DiffPart[]) => {
  let same = 0;
  let total = 0;
  for (const part of parts) {
    const length = part.text.trim().length;
    total += length;
    if (part.kind === "same") same += length * 2;
  }
  return total ? same / total : 1;
};

/**
 * A line diff in which a run of removed lines followed by as many added lines
 * is shown as those lines edited, word by word, where they're alike enough.
 */
export const diffLines = (before: string, after: string): DiffLine[] => {
  const parts = diffTokens(before.split("\n"), after.split("\n"));
  const lines: DiffLine[] = [];
  for (let index = 0; index < parts.length; ) {
    if (parts[index].kind !== "removed") {
      lines.push(parts[index++]);
      continue;
    }
    const removed: string[] = [];
    while (parts[index]?.kind === "removed") removed.push(parts[index++].text);
    const added: string[] = [];
    while (parts[index]?.kind === "added") added.push(parts[index++].text);
    if (removed.length === added.length) {
      removed.forEach((line, n) => {
        const parts = diffTokens(words(line), words(added[n]));
        if (similarity(parts) >= MIN_SIMILARITY) {
          lines.push({ kind: "changed", parts });
        } else {
          lines.push({ kind: "removed", text: line });
          lines.push({ kind: "added", text: added[n] });
        }
      });
    } else {
      for (const text of removed) lines.push({ kind: "removed", text });
      for (const text of added) lines.push({ kind: "added", text });
    }
  }
  return lines;
};

/**
 * The changed lines with a little context around them, as separate hunks.
 */
export const diffHunks = (lines: DiffLine[], context = 2) => {
  const keep = lines.map(() => false);
  lines.forEach((line, index) => {
    if (line.kind === "same") return;
    for (
      let n = Math.max(0, index - context);
      n <= Math.min(lines.length - 1, index + context);
      n++
    ) {
      keep[n] = true;
    }
  });
  const hunks: DiffLine[][] = [];
  lines.forEach((line, index) => {
    if (!keep[index]) return;
    if (index === 0 || !keep[index - 1]) hunks.push([]);
    hunks.at(-1)?.push(line);
  });
  return hunks;
};
