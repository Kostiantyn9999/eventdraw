import React, { useContext, useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFilm, faImage } from "@fortawesome/free-solid-svg-icons";
import type { MpSdk } from "bundle/sdk";
import { MediaPanel, MediaPanelHeader } from "./MediaPanel";
import { AppContext } from "src/AppContext";
import preVideos from "src/constants/preVideos";
import { MediaKind, mediaDimensions, placeMedia, validateMediaFile } from "src/media";
import { getProjectUploads, listProjectMedia, ProjectMediaItem, uploadProjectMedia, watchProjectUploads } from "src/projectMedia";
import ArtImporter from "./ArtImporter";
import VideoImporter from "./VideoImporter";

type Props = {
  project: string;
  inputComponent: MpSdk.Scene.IComponent | null;
  onClose: () => void;
};

const SettingArt = ({ project, inputComponent, onClose }: Props) => {
  const { scene, sdk } = useContext(AppContext);
  const operation = useRef<AbortController | null>(null);
  const [activeKind, setActiveKind] = useState<MediaKind>("image");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [uploads, setUploads] = useState(() => getProjectUploads(project));

  useEffect(() => () => operation.current?.abort(), []);
  useEffect(() => watchProjectUploads(project, () => setUploads(getProjectUploads(project))), [project]);

  const library = listProjectMedia(uploads, scene);

  const cancel = () => {
    operation.current?.abort();
    operation.current = null;
    setStatus("");
  };

  const importMedia = async (kind: MediaKind, source: File | string | ProjectMediaItem) => {
    if (!inputComponent || !scene.loaded || operation.current) return;
    const current = new AbortController();
    operation.current = current;
    setError("");
    setStatus(source instanceof File ? "Uploading media..." : "Loading media...");
    const finish = () => {
      if (current.signal.aborted) return;
      operation.current = null;
      setStatus("");
    };
    try {
      let url: string;
      if (source instanceof File) {
        validateMediaFile(source, kind);
        const item = await uploadProjectMedia(project, kind, source, current.signal);
        if (current.signal.aborted) return;
        setUploads(getProjectUploads(project));
        if (!item.savedInBrowser) setError("Browser storage is unavailable. This upload is listed for this session only.");
        url = item.url;
      } else {
        url = typeof source === "string" ? new URL(source, window.location.href).href : source.url;
      }
      const sampleRatio = kind === "video" && typeof source === "string"
        ? preVideos.find(sample => sample.path === source)?.aspectRatio
        : undefined;
      const dimensions = sampleRatio
        ? { width: 2, height: 2 / sampleRatio }
        : await mediaDimensions(kind, source instanceof File ? source : url, current.signal);
      if (current.signal.aborted) return;
      setStatus("Click a wall or model.");
      await placeMedia(sdk.sdk, scene, inputComponent, { kind, url, ...dimensions }, current.signal, finish);
    } catch (reason) {
      if (current.signal.aborted) return;
      finish();
      setError(reason instanceof Error ? reason.message : "Media could not be added. Please try again.");
    }
  };

  const disabled = !!status || !inputComponent || !scene.loaded;
  return (
    <MediaPanel>
      <MediaPanelHeader title="Media library" onClose={onClose} />
      <div className="media-panel-body">
        <div className="media-kind-switch" role="radiogroup" aria-label="Media type">
          {(["image", "video"] as const).map(kind => (
            <label key={kind}>
              <input type="radio" name="media-library-kind" checked={activeKind === kind}
                disabled={!!status} onChange={() => { setActiveKind(kind); setError(""); }} />
              <span>
                <FontAwesomeIcon icon={(kind === "image" ? faImage : faFilm) as any} />
                {kind === "image" ? "Images" : "Videos"}
              </span>
            </label>
          ))}
        </div>
        {(!scene.loaded || !inputComponent) && <p className="media-notice" role="status">Loading viewer…</p>}
        {status && <div className="media-notice">
          <span role="status">{status}</span>
          <button type="button" onClick={cancel}>Cancel</button>
        </div>}
        {error && <p className="media-notice" role="alert">{error}</p>}
        {activeKind === "image"
          ? <ArtImporter items={library.images} disabled={disabled} onSelect={source => importMedia("image", source)} />
          : <VideoImporter items={library.videos} disabled={disabled} onSelect={source => importMedia("video", source)} />}
      </div>
    </MediaPanel>
  );
};

export default SettingArt;
