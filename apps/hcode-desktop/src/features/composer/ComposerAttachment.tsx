import { File, FileCode2, FileImage, Maximize2, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { ComposerAttachment as ComposerAttachmentValue } from "./composerTypes";

const codeExtensions = new Set(["arkts", "css", "ets", "html", "js", "json", "jsx", "md", "ts", "tsx"]);

export function ComposerAttachment({ attachment, onRemove, runtime }: {
  attachment: ComposerAttachmentValue;
  onRemove: () => void;
  runtime: AppServerRuntimeController;
}) {
  const isCode = codeExtensions.has(attachment.extension);
  const Icon = attachment.kind === "image" ? FileImage : isCode ? FileCode2 : File;
  const suppliedPreviewUrl = attachment.kind === "image" ? attachment.previewUrl : null;
  const readFsFile = runtime.readFsFile;
  const [previewUrl, setPreviewUrl] = useState<string | null>(attachment.kind === "image" ? attachment.previewUrl : null);
  const [large, setLarge] = useState(false);

  useEffect(() => {
    if (attachment.kind !== "image") return;
    if (suppliedPreviewUrl) {
      setPreviewUrl(suppliedPreviewUrl);
      return;
    }
    setPreviewUrl(null);
    let cancelled = false;
    let objectUrl: string | null = null;
    void readFsFile({ path: attachment.path }).then((response) => {
      const bytes = Uint8Array.from(atob(response.dataBase64), (character) => character.charCodeAt(0));
      objectUrl = URL.createObjectURL(new Blob([bytes], { type: `image/${attachment.extension === "jpg" ? "jpeg" : attachment.extension}` }));
      if (!cancelled) setPreviewUrl(objectUrl);
    }).catch(() => undefined);
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attachment.extension, attachment.kind, attachment.path, readFsFile, suppliedPreviewUrl]);

  return (
    <>
      <div className={`attachment-chip attachment-${attachment.kind === "image" ? "image" : isCode ? "code" : "file"}`} title={attachment.path}>
        {attachment.kind === "image" && previewUrl
          ? <button className="attachment-preview-button" onClick={() => setLarge(true)} title="放大预览" type="button"><img alt={attachment.name} src={previewUrl} /><Maximize2 size={11} /></button>
          : <Icon size={20} />}
        <span><strong>{attachment.name}</strong><small>{attachment.extension ? attachment.extension.toUpperCase() : "FILE"}</small></span>
        <button type="button" aria-label={`移除 ${attachment.name}`} onClick={onRemove}><X size={13} /></button>
      </div>
      {large && previewUrl ? <div aria-label="待发送图片预览" aria-modal="true" className="hcode-attachment-lightbox" onClick={() => setLarge(false)} role="dialog"><div className="hcode-attachment-lightbox__surface" onClick={(event) => event.stopPropagation()}><header><strong>{attachment.name}</strong><button aria-label="关闭预览" onClick={() => setLarge(false)} type="button"><X size={17} /></button></header><img alt={attachment.name} src={previewUrl} /><footer><Maximize2 size={13} /><span>{attachment.path}</span></footer></div></div> : null}
    </>
  );
}
