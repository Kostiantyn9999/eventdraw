import React, { ChangeEvent, useRef } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlay, faUpload } from "@fortawesome/free-solid-svg-icons";
import preVideos from "src/constants/preVideos";
import type { MediaPickerProps } from "./ArtImporter";
import UploadedMediaList from "./UploadedMediaList";
import "./media-picker.css";

const VideoImporter = ({ items, disabled, onSelect }: MediaPickerProps) => {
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
        Upload video
      </button>
      <input ref={pickerRef} type="file" hidden accept=".mp4,.webm,.ogv" onChange={onFilesPicked} />

      <UploadedMediaList kind="video" items={items} disabled={disabled} onSelect={onSelect} />

      <section>
        <h3>Samples</h3>
        <div className="media-picker-samples media-picker-video-samples">
          {preVideos.map((sample, index) => (
            <button key={sample.path} type="button" className="media-picker-sample" disabled={disabled}
              onClick={() => onSelect(sample.path)} aria-label={`Place sample video ${index + 1}`}>
              <img src={sample.thumb} alt="" />
              <span className="media-picker-play" aria-hidden="true"><FontAwesomeIcon icon={faPlay as any} /></span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

export default VideoImporter;
