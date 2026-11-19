import type { MpSdk } from "bundle/sdk";
import type { IScene } from "./interfaces";
import enviroment from "./constants/enviroment";
import { SHAPE } from "./types/shape";
import { createMediaSurfacePicker } from "./mediaSurface";

export type MediaKind = "image" | "video";
export type MediaAsset = { kind: MediaKind; url: string; width: number; height: number };

export function mediaReadUrl(source: string): string {
  const url = new URL(source, window.location.href).href;
  const uploads = enviroment.HOST + "/uploads/";
  // The API download response includes CORS headers for WebGL and video range requests.
  return url.startsWith(uploads)
    ? enviroment.HOST + "/index.php/downloadcommon/uploads/" + url.slice(uploads.length)
    : url;
}

export function validateMediaFile(file: File, kind: MediaKind) {
  const extensions = kind === "image" ? /\.(png|jpe?g|webp)$/i : /\.(mp4|webm|ogv)$/i;
  if (!file.size || !extensions.test(file.name) ||
    (file.type && !file.type.startsWith(`${kind}/`))) {
    throw new Error(kind === "image"
      ? "Choose a PNG, JPG or WebP image."
      : "Choose an MP4, WebM or OGV video.");
  }
}

export function mediaDimensions(
  kind: MediaKind, source: File | string, signal: AbortSignal
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const video = kind === "video" ? document.createElement("video") : null;
    const media = video ?? new Image();
    const src = typeof source === "string" ? mediaReadUrl(source) : URL.createObjectURL(source);
    const finish = (width = 0, height = 0) => {
      clearTimeout(timeout);
      media.onload = media.onerror = null;
      if (video) video.onloadedmetadata = null;
      signal.removeEventListener("abort", fail);
      media.removeAttribute("src");
      video?.load();
      if (typeof source !== "string") URL.revokeObjectURL(src);
      if (width && height) resolve({ width: 2, height: 2 * height / width });
      else reject(new Error(`This ${kind} could not be loaded. Check the file format and try again.`));
    };
    const fail = () => finish();
    const timeout = window.setTimeout(fail, 20000);
    if (signal.aborted) return fail();
    signal.addEventListener("abort", fail, { once: true });
    media.onerror = fail;
    if (video) {
      video.preload = "metadata";
      video.onloadedmetadata = () => finish(video.videoWidth, video.videoHeight);
    } else {
      const image = media as HTMLImageElement;
      image.onload = () => finish(image.naturalWidth, image.naturalHeight);
    }
    if (typeof source === "string") media.crossOrigin = "anonymous";
    media.src = src;
  });
}

// A click on a model goes to both mp.input and the model's own selection spy.
// Keep the host's property panel from taking over during that same click.
const placementSelection = new WeakMap<IScene, MpSdk.Scene.INode | null>();
export function canSelectDuringPlacement(scene: IScene, node: MpSdk.Scene.INode) {
  return !placementSelection.has(scene) || placementSelection.get(scene) === node;
}

export async function placeMedia(
  sdk: MpSdk,
  scene: IScene,
  input: MpSdk.Scene.IComponent,
  asset: MediaAsset,
  signal: AbortSignal,
  onFinish: () => void
): Promise<void> {
  const [object] = await sdk.Scene.createObjects(1);
  if (signal.aborted) return;
  // SDK-generated IDs are only unique within one SDK object.
  const node = object.addNode(`media-${input.context.three.MathUtils.generateUUID()}`);
  node.name = asset.kind === "image" ? "Image" : "Video";
  const component = node.addComponent(asset.kind === "image" ? "mp.artImage" : "mp.artVideo", {
    url: asset.url, width: asset.width, height: asset.height,
  });
  const subscriptions: Array<{ cancel(): void }> = [];
  const previousEvents = input.inputs!.eventsEnabled;
  let finished = false;
  const cleanup = () => {
    finished = true;
    subscriptions.forEach(subscription => subscription.cancel());
    input.inputs!.eventsEnabled = previousEvents;
    signal.removeEventListener("abort", cancel);
    window.removeEventListener("keydown", escape);
  };
  const cancel = () => {
    if (finished) return;
    cleanup();
    placementSelection.delete(scene);
    node.stop();
    onFinish();
  };
  const escape = (event: KeyboardEvent) => { if (event.key === "Escape") cancel(); };

  try {
    node.start();
    const root = component.outputs.objectRoot!;
    root.visible = false;
    // Prevent the moving preview from intercepting its own placement ray.
    component.outputs.collider = null;
    placementSelection.set(scene, null);
    signal.addEventListener("abort", cancel, { once: true });
    window.addEventListener("keydown", escape);
    const pick = createMediaSurfacePicker(scene, component.context);
    let scan: MpSdk.Pointer.Intersection | null = null;
    let pointer: { x: number; y: number } | null = null;
    const updatePreview = () => {
      const placement = pick(pointer, scan);
      root.visible = !!placement;
      if (placement) {
        const { x, y, z, rotation, pitch } = placement;
        Object.assign(component.inputs!, { x, y, z, rotation, pitch });
      }
      return placement;
    };
    subscriptions.push(sdk.Pointer.intersection.subscribe(hit => {
      scan = hit;
      updatePreview();
    }));
    subscriptions.push(input.spyOnEvent({
      eventType: "INTERACTION.POINTER_MOVE",
      onEvent: ({ position }) => {
        pointer = position;
        updatePreview();
      },
    }));
    subscriptions.push(input.spyOnEvent({
      eventType: "INTERACTION.CLICK",
      onEvent: ({ position }) => {
        pointer = position ?? pointer;
        if (finished) return;
        const placement = updatePreview();
        if (!placement) return;
        placementSelection.set(scene, node);
        // The host's click spy can run on a later SDK frame. Keep the selection
        // until the viewer receives the user's next physical input.
        const viewerDocument = component.context.renderer.domElement.ownerDocument;
        const releaseSelection = () => {
          if (placementSelection.get(scene) === node) placementSelection.delete(scene);
          viewerDocument.removeEventListener("pointerdown", releaseSelection, true);
          viewerDocument.removeEventListener("keydown", releaseSelection, true);
        };
        viewerDocument.addEventListener("pointerdown", releaseSelection, true);
        viewerDocument.addEventListener("keydown", releaseSelection, true);
        cleanup();
        Object.assign(component.inputs!, placement);
        component.outputs.collider = root;
        if (scene.spy) component.spyOnEvent(scene.spy);
        scene.addObject(node);
        onFinish();
        scene.spy?.onEvent({ node, type: asset.kind === "image" ? SHAPE.ART : SHAPE.VIDEO });
      },
    }));
    subscriptions.push(input.spyOnEvent({
      eventType: "INTERACTION.KEY",
      onEvent: (event: any) => { if (event.key === 27 || event.key === "Escape") cancel(); },
    }));
    input.inputs!.eventsEnabled = true;
  } catch (error) {
    cleanup();
    placementSelection.delete(scene);
    node.stop();
    throw error;
  }
}
