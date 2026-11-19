import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTimes } from "@fortawesome/free-solid-svg-icons";
import "./media-panel.css";

export function MediaPanel({ children }: { children: React.ReactNode }) {
  return <div className="media-panel">{children}</div>;
}

export function MediaPanelHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <header className="media-panel-header">
      <h2>{title}</h2>
      <button type="button" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose}>
        <FontAwesomeIcon icon={faTimes as any} />
      </button>
    </header>
  );
}
