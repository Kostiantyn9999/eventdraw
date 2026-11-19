import React, { ChangeEvent, useRef } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faUpload } from "@fortawesome/free-solid-svg-icons";
import preArts from "src/constants/preArts";
import type { ProjectMediaItem } from "src/projectMedia";
import UploadedMediaList from "./UploadedMediaList";
import "./media-picker.css";

export type MediaPickerProps = {
  items: ProjectMediaItem[];
  disabled: boolean;
  onSelect: (source: File | string | ProjectMediaItem) => void;
};

const ArtImporter = ({ items, disabled, onSelect }: MediaPickerProps) => {
  const pickerRef = useRef<HTMLInputElement>(null);
  const onFilesPicked = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) onSelect(file);
  };

  return (
    <div className="media-picker">
      <button type="button" className="media-picker-upload" disabled={disabled} onClick={() => pickerRef.current?.click()}>
        <FontAwesomeIcon icon={faUpload as any} aria-hidden="true" />
        Upload image
      </button>
      <input ref={pickerRef} type="file" hidden accept=".png,.jpg,.jpeg,.webp" onChange={onFilesPicked} />

      <UploadedMediaList kind="image" items={items} disabled={disabled} onSelect={onSelect} />

      <section>
        <h3>Samples</h3>
        <div className="media-picker-samples">
          {preArts.map((sample, index) => (
            <button key={sample.path} type="button" className="media-picker-sample" disabled={disabled}
              onClick={() => onSelect(sample.path)} aria-label={`Place sample image ${index + 1}`}>
              <img src={sample.path} alt="" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

export default ArtImporter;
