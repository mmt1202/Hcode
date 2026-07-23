export type ComposerTrigger = {
  trigger: "/" | "@" | "#" | "$";
  query: string;
  start: number;
  end: number;
};

const triggerChars = new Set(["/", "@", "#", "$"]);

export function findComposerTrigger(
  value: string,
  cursor: number,
): ComposerTrigger | null {
  const safeCursor = Math.max(0, Math.min(cursor, value.length));
  const left = value.slice(0, safeCursor);
  const triggerStart = Math.max(
    left.lastIndexOf("/"),
    left.lastIndexOf("@"),
    left.lastIndexOf("#"),
    left.lastIndexOf("$"),
  );
  if (triggerStart === -1) return null;

  const query = value.slice(triggerStart + 1, safeCursor);
  if (/\s/.test(query)) return null;

  const trigger = value[triggerStart];
  if (!triggerChars.has(trigger)) return null;

  const previous = triggerStart > 0 ? value[triggerStart - 1] : "";
  if (previous && !/\s|[([{]/.test(previous)) return null;

  return {
    end: safeCursor,
    query,
    start: triggerStart,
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
