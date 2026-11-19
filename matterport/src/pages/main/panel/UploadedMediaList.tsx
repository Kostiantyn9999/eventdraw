import React, { useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEye, faFilm, faImage, faTimes } from "@fortawesome/free-solid-svg-icons";
import { MediaKind, mediaReadUrl } from "src/media";
import type { ProjectMediaItem } from "src/projectMedia";

type Props = {
  kind: MediaKind;
  items: ProjectMediaItem[];
  disabled: boolean;
  onSelect: (item: ProjectMediaItem) => void;
};

export default function UploadedMediaList({ kind, items, disabled, onSelect }: Props) {
  const [preview, setPreview] = useState<ProjectMediaItem | null>(null);
  const [failed, setFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (preview) dialog.current?.showModal();
  }, [preview]);

  if (!items.length) return null;
  return (
    <section>
      <h3>Uploads</h3>
      <div className="media-picker-files">
        {items.map(item => (
          <div key={item.url} className="media-picker-file-row">
            <button type="button" className="media-picker-file" disabled={disabled}
              onClick={() => onSelect(item)} title={`Place ${item.name}`} aria-label={`Place ${item.name}`}>
              <span className="media-picker-file-thumb" aria-hidden="true">
                <FontAwesomeIcon icon={(kind === "image" ? faImage : faFilm) as any} />
                {kind === "image" && <img crossOrigin="anonymous" src={mediaReadUrl(item.url)} alt="" loading="lazy"
                  onError={event => { event.currentTarget.hidden = true; }} />}
              </span>
              <span className="media-picker-file-name">{item.name}</span>
            </button>
            <button type="button" className="media-picker-open" aria-haspopup="dialog"
              title={`Open ${item.name}`} aria-label={`Open ${item.name}`}
              onClick={event => {
                opener.current = event.currentTarget;
                setFailed(false);
                setPreview(item);
              }}>
              <FontAwesomeIcon icon={faEye as any} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
      {preview && <dialog ref={dialog} className="media-upload-preview" aria-label={preview.name}
        onKeyDown={event => { if (event.key === "Escape") event.stopPropagation(); }}
        onClose={() => { setPreview(null); opener.current?.focus(); }}>
        <header>
          <strong>{preview.name}</strong>
          <button type="button" aria-label="Close preview" onClick={() => dialog.current?.close()}>
            <FontAwesomeIcon icon={faTimes as any} aria-hidden="true" />
          </button>
        </header>
        {failed
          ? <p role="alert">This {kind} could not be opened.</p>
          : kind === "image"
            ? <img crossOrigin="anonymous" src={mediaReadUrl(preview.url)} alt={preview.name} onError={() => setFailed(true)} />
            : <video crossOrigin="anonymous" src={mediaReadUrl(preview.url)} aria-label={preview.name} controls playsInline preload="metadata"
                onError={() => setFailed(true)} />}
      </dialog>}
    </section>
  );
}
