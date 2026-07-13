import { File, FileCode2, FileImage, X } from "lucide-react";
import type { ComposerAttachment as ComposerAttachmentValue } from "./composerTypes";

const codeExtensions = new Set(["arkts", "css", "ets", "html", "js", "json", "jsx", "md", "ts", "tsx"]);

export function ComposerAttachment({ attachment, onRemove }: {
  attachment: ComposerAttachmentValue;
  onRemove: () => void;
}) {
  const isCode = codeExtensions.has(attachment.extension);
  const Icon = attachment.kind === "image" ? FileImage : isCode ? FileCode2 : File;
  return (
    <div className={`attachment-chip attachment-${attachment.kind === "image" ? "image" : isCode ? "code" : "file"}`} title={attachment.path}>
      {attachment.kind === "image" && attachment.previewUrl
        ? <img alt="" src={attachment.previewUrl} />
        : <Icon size={20} />}
      <span><strong>{attachment.name}</strong><small>{attachment.extension ? attachment.extension.toUpperCase() : "FILE"}</small></span>
      <button type="button" aria-label={`移除 ${attachment.name}`} onClick={onRemove}><X size={13} /></button>
    </div>
  );
}
