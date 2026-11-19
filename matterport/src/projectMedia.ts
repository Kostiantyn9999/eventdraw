import enviroment from "./constants/enviroment";
import { saveMatterportFile } from "./controllers/matterport";
import type { IScene } from "./interfaces";
import type { MediaKind } from "./media";

export type ProjectMediaItem = { name: string; url: string };
type ProjectMediaLibrary = { images: ProjectMediaItem[]; videos: ProjectMediaItem[] };
type Upload = ProjectMediaItem & { kind: MediaKind; uploadedAt: number };

const sessionOnly = new Map<string, Upload[]>();

function storagePrefix(project: string) {
  return "matterport.uploads:" + encodeURIComponent(project) + ":";
}

export function getProjectUploads(project: string): Upload[] {
  const uploads = [...(sessionOnly.get(project) || [])];
  const prefix = storagePrefix(project);
  try {
    const storage = window.localStorage;
    for (const key of Object.keys(storage)) {
      if (!key.startsWith(prefix)) continue;
      const url = key.slice(prefix.length);
      try {
        const record = JSON.parse(storage.getItem(key) || "null");
        if (/^https?:\/\//i.test(url) && typeof record?.name === "string" &&
            (record.kind === "image" || record.kind === "video") && Number.isFinite(record.uploadedAt)) {
          uploads.push({ url, name: record.name, kind: record.kind, uploadedAt: record.uploadedAt });
        }
      } catch { /* Ignore an unreadable entry and continue listing other uploads. */ }
    }
  } catch { /* Embedded viewers may have browser storage disabled. */ }
  return uploads.sort((a, b) => b.uploadedAt - a.uploadedAt);
}

export function watchProjectUploads(project: string, refresh: () => void) {
  const prefix = storagePrefix(project);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith(prefix)) refresh();
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

export function listProjectMedia(uploads: Upload[], scene: IScene): ProjectMediaLibrary {
  const library: ProjectMediaLibrary = { images: [], videos: [] };
  const seen = new Set<string>();
  for (const upload of uploads) {
    if (seen.has(upload.url)) continue;
    seen.add(upload.url);
    library[upload.kind === "image" ? "images" : "videos"].push(upload);
  }
  for (const node of scene.getObjects()) {
    for (const component of node.componentIterator()) {
      const image = component.componentType === "mp.artImage";
      if (!image && component.componentType !== "mp.artVideo") continue;
      const url = component.inputs?.url;
      if (typeof url !== "string" || !url.startsWith(enviroment.HOST + "/uploads/") || seen.has(url)) continue;
      seen.add(url);
      const filename = new URL(url).pathname.split("/").pop() || node.name;
      let name = filename;
      try { name = decodeURIComponent(filename); } catch { /* Keep the stored filename. */ }
      library[image ? "images" : "videos"].push({ name: name.replace(/^\d{10}-/, ""), url });
    }
  }
  return library;
}

export async function uploadProjectMedia(project: string, kind: MediaKind, file: File, signal: AbortSignal) {
  const response = await saveMatterportFile(file, signal);
  if (typeof response?.url !== "string" || !response.url.trim()) {
    throw new Error("The upload service did not return a file URL.");
  }
  const url = new URL(response.url, enviroment.HOST + "/");
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Invalid uploaded file URL.");
  const record = { name: file.name, kind, uploadedAt: Date.now() };
  try {
    // One key per file keeps simultaneous uploads in different tabs independent.
    window.localStorage.setItem(storagePrefix(project) + url.href, JSON.stringify(record));
    return { name: file.name, url: url.href, savedInBrowser: true };
  } catch {
    const uploads = sessionOnly.get(project) || [];
    uploads.push({ ...record, url: url.href });
    sessionOnly.set(project, uploads);
    return { name: file.name, url: url.href, savedInBrowser: false };
  }
}
