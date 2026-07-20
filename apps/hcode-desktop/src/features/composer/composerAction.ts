export interface ComposerActionInput {
  activeTurnId: string | null;
  hasContent: boolean;
  sending: boolean;
}

export interface ComposerAction {
  disabled: boolean;
  kind: "send" | "steer" | "stop";
  label: string;
}

export function deriveComposerAction({ activeTurnId, hasContent, sending }: ComposerActionInput): ComposerAction {
  if (activeTurnId && !hasContent) {
    return {
      disabled: sending,
      kind: "stop",
      label: sending ? "正在停止" : "停止任务",
    };
  }
  if (activeTurnId) {
    return {
      disabled: sending,
      kind: "steer",
      label: sending ? "正在追加" : "追加要求",
    };
  }
  return {
    disabled: sending || !hasContent,
    kind: "send",
    label: sending ? "正在发送" : "发送",
  };
}
