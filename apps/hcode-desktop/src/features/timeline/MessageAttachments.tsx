import { AtSign, ExternalLink, Eye, FileImage, FileSearch2, FolderSearch, Maximize2, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { TimelineAttachment } from "../threads/threadTypes";

type Preview = { kind: "image"; src: string; path: string } | { kind: "text"; path: string; text: string } | { kind: "binary"; path: string };

export function MessageAttachments({ attachments, runtime }: { attachments: TimelineAttachment[]; runtime?: AppServerRuntimeController }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loadingPath, setLoadingPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => {
    if (preview?.kind === "image" && preview.src.startsWith("blob:")) URL.revokeObjectURL(preview.src);
  }, [preview]);

  async function previewAttachment(attachment: TimelineAttachment) {
    setError(null);
    if (attachment.kind === "skill") return;
    if (/^(?:https?:|data:|blob:)/.test(attachment.source)) {
      setPreview({ kind: "image", path: attachment.source, src: attachment.source });
      return;
    }
    if (!runtime) return;
    setLoadingPath(attachment.source);
    try {
      const response = await runtime.readFsFile({ path: attachment.source });
      const bytes = Uint8Array.from(atob(response.dataBase64), (character) => character.charCodeAt(0));
      const mime = imageMime(attachment.source);
      if (mime) {
        const src = URL.createObjectURL(new Blob([bytes], { type: mime }));
        setPreview({ kind: "image", path: attachment.source, src });
      } else if (bytes.includes(0)) {
        setPreview({ kind: "binary", path: attachment.source });
      } else {
        const text = new TextDecoder().decode(bytes);
        setPreview({ kind: "text", path: attachment.source, text: text.slice(0, 80_000) });
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "无法预览附件");
    } finally {
      setLoadingPath(null);
    }
  }

  return (
    <>
      <div className="hcode-message-attachments">
        {attachments.map((attachment, index) => {
          const Icon = attachment.kind === "skill" ? Sparkles : attachment.kind === "mention" ? AtSign : FileImage;
          const canPreview = attachment.kind !== "skill";
          const isImage = attachment.kind === "image" || attachment.kind === "localImage" || Boolean(imageMime(attachment.source));
          if (isImage) return <div className="hcode-message-attachment hcode-message-attachment--image" key={`${attachment.kind}:${attachment.source}:${index}`} title={attachment.source}>
            <button disabled={loadingPath === attachment.source} onClick={() => void previewAttachment(attachment)} type="button">
              <InlineAttachmentImage attachment={attachment} runtime={runtime} />
              <span className="hcode-message-attachment__image-label"><FileImage size={14} />{attachment.label}<Maximize2 size={13} /></span>
            </button>
          </div>;
          return (
            <div className="hcode-message-attachment" key={`${attachment.kind}:${attachment.source}:${index}`} title={attachment.source}>
              <button disabled={!canPreview || loadingPath === attachment.source} onClick={() => void previewAttachment(attachment)} type="button">
                <Icon size={15} /><span>{attachment.label}</span><small>{attachment.kind === "skill" ? "Skill" : attachment.kind === "mention" ? "文件" : "图片"}</small>
                {canPreview ? <Eye size={13} /> : null}
              </button>
              {canPreview && !/^(?:https?:|data:|blob:)/.test(attachment.source) ? (
                <div className="hcode-message-attachment__actions">
                  <button aria-label={`在 HCode 中打开 ${attachment.label}`} onClick={() => window.dispatchEvent(new CustomEvent("hcode:openReference", { detail: { path: attachment.source } }))} title="在 HCode 中打开" type="button"><FileSearch2 size={12} /></button>
                  <button aria-label={`使用系统打开 ${attachment.label}`} onClick={() => void window.hcodeDesktop?.openPath?.(attachment.source)} title="使用系统打开" type="button"><ExternalLink size={12} /></button>
                  <button aria-label={`在文件夹中定位 ${attachment.label}`} onClick={() => void window.hcodeDesktop?.showItemInFolder?.(attachment.source)} title="在文件夹中定位" type="button"><FolderSearch size={12} /></button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      {error ? <p className="hcode-attachment-error" role="alert">{error}</p> : null}
      {preview ? (
        <div aria-label="附件预览" aria-modal="true" className="hcode-attachment-lightbox" onClick={() => setPreview(null)} role="dialog">
          <div className="hcode-attachment-lightbox__surface" onClick={(event) => event.stopPropagation()}>
            <header><strong title={preview.path}>{preview.path.split(/[\\/]/).pop()}</strong><button aria-label="关闭预览" onClick={() => setPreview(null)} type="button"><X size={17} /></button></header>
            {preview.kind === "image" ? <img alt={preview.path.split(/[\\/]/).pop() ?? "附件图片"} src={preview.src} /> : null}
            {preview.kind === "text" ? <pre>{preview.text}</pre> : null}
            {preview.kind === "binary" ? <p>该附件是二进制文件，无法生成文本预览。</p> : null}
            <footer><Maximize2 size={13} /><span>{preview.path}</span></footer>
          </div>
        </div>
      ) : null}
    </>
  );
}

function InlineAttachmentImage({ attachment, runtime }: { attachment: TimelineAttachment; runtime?: AppServerRuntimeController }) {
  const suppliedSrc = /^(?:https?:|data:|blob:)/.test(attachment.source) ? attachment.source : "";
  const [src, setSrc] = useState(suppliedSrc);
  const readFsFile = runtime?.readFsFile;
  useEffect(() => {
    if (suppliedSrc || !readFsFile) return;
    let disposed = false;
    let objectUrl = "";
    void readFsFile({ path: attachment.source }).then((response) => {
      if (disposed) return;
      const bytes = Uint8Array.from(atob(response.dataBase64), (character) => character.charCodeAt(0));
      objectUrl = URL.createObjectURL(new Blob([bytes], { type: imageMime(attachment.source) ?? "application/octet-stream" }));
      setSrc(objectUrl);
    }).catch(() => undefined);
    return () => {
      disposed = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attachment.source, readFsFile, suppliedSrc]);
  return src ? <img alt={attachment.label} loading="lazy" src={src} /> : <span className="hcode-message-attachment__image-loading"><FileImage size={22} />正在读取图片…</span>;
}

function imageMime(path: string) {
  const extension = path.split(".").pop()?.toLowerCase();
  return ({ avif: "image/avif", bmp: "image/bmp", gif: "image/gif", jpeg: "image/jpeg", jpg: "image/jpeg", png: "image/png", svg: "image/svg+xml", webp: "image/webp" } as Record<string, string>)[extension ?? ""] ?? null;
}
