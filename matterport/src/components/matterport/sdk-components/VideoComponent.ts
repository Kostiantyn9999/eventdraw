import { ComponentInteractionType, SceneComponent } from "./SceneComponent";
import type * as THREE from "three";
import { mediaReadUrl } from "src/media";
import { MediaAttachmentTransform, ModelAttachment, ResolveModelComponent } from "./MediaAttachment";
import { SHAPE } from "types/shape";

type IInputs = {
  url: string | HTMLVideoElement | null;
  x: number;
  y: number;
  z: number;
  rotation: number;
  pitch: number;
  width: number;
  height: number;
  attachment: ModelAttachment | null;
};

export class VideoComponent extends SceneComponent {
  private root!: THREE.Object3D;
  private video?: HTMLVideoElement;
  private plane?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

  private mount: MediaAttachmentTransform;

  constructor(resolve: ResolveModelComponent) {
    super();
    this.mount = new MediaAttachmentTransform(resolve);
  }

  events = {
    [ComponentInteractionType.CLICK]: true,
    [ComponentInteractionType.HOVER]: false,
  };

  inputs: IInputs = {
    url: null,
    x: 0,
    y: 0,
    z: 0,
    rotation: 0,
    pitch: 0,
    width: 1,
    height: 1,
    attachment: null,
  };

  onInit() {
    const THREE = this.context.three;
    this.root = new THREE.Object3D();
    this.outputs.objectRoot = this.root;
    this.outputs.collider = this.root;

    this.createTexture();
    this.onInputsUpdated();
  }

  onInputsUpdated() {
    if (!this.plane) return;
    const { x, y, z, rotation, pitch, width, height } = this.inputs;
    this.plane.position.set(x, y, z);
    this.plane.rotation.set(pitch * Math.PI / 180, rotation * Math.PI / 180, 0, "YXZ");
    this.plane.scale.set(width, height, 1);
  }

  onTick() {
    this.mount.update(this.root, this.inputs.attachment);
  }

  private createTexture() {
    const { url } = this.inputs;
    if (!url) return;
    const THREE = this.context.three;
    if (typeof url === "string") {
      this.video = this.createVideoElement();
      this.video.src = mediaReadUrl(url);
    } else {
      this.video = url;
    }
    const texture = new THREE.VideoTexture(this.video);
    this.video.play().catch(() => {});

    const geometry = new THREE.PlaneGeometry();
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      side: THREE.DoubleSide,
    });
    const plane = new THREE.Mesh(geometry, material);
    this.root.add(plane);
    this.plane = plane;
  }

  onDestroy() {
    if (this.video && typeof this.inputs.url === "string") {
      this.video.pause();
      this.video.removeAttribute("src");
      this.video.load();
    }
    this.plane?.material.map?.dispose();
    this.plane?.material.dispose();
    this.plane?.geometry.dispose();
  }

  private createVideoElement() {
    const video = document.createElement("video");
    video.crossOrigin = "anonymous";
    video.autoplay = true;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;

    return video;
  }

  onEvent(eventType: string, eventData: unknown) {
    if (eventType === ComponentInteractionType.CLICK) {
      this.notify(ComponentInteractionType.CLICK, {
        node: this.context.root,
        type: SHAPE.VIDEO,
      });
    }
  }
}

export const artVideoType = "mp.artVideo";
