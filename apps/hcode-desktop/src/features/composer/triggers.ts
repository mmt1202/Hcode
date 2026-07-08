export type ComposerTrigger = {
  trigger: "/" | "@" | "$";
  query: string;
  start: number;
  end: number;
};

const triggerChars = new Set(["/", "@", "$"]);

export function findComposerTrigger(
  value: string,
  cursor: number,
): ComposerTrigger | null {
  const safeCursor = Math.max(0, Math.min(cursor, value.length));
  const left = value.slice(0, safeCursor);
  const tokenStart =
    Math.max(left.lastIndexOf(" "), left.lastIndexOf("\n"), left.lastIndexOf("\t")) +
    1;
  const token = value.slice(tokenStart, safeCursor);
  const trigger = token[0];

  if (!triggerChars.has(trigger)) {
    return null;
  }

  return {
    end: safeCursor,
    query: token.slice(1),
    start: tokenStart,
    trigger: trigger as ComposerTrigger["trigger"],
  };
}

export function replaceComposerTrigger(
  value: string,
  match: ComposerTrigger,
  replacement: string,
) {
  return `${value.slice(0, match.start)}${replacement}${value.slice(match.end)}`;
}
