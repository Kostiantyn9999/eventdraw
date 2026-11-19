import type * as THREE from "three";
import { mediaReadUrl } from "src/media";
import { MediaAttachmentTransform, ModelAttachment, ResolveModelComponent } from "./MediaAttachment";
import { SHAPE } from "types/shape";
import { ComponentInteractionType, SceneComponent } from "./SceneComponent";

type IInput = {
  url: string | null;
  x: number;
  y: number;
  z: number;
  rotation: number;
  pitch: number;
  width: number;
  height: number;
  attachment: ModelAttachment | null;
};

export class ArtImageComponent extends SceneComponent {
  private root!: THREE.Object3D;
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

  inputs: IInput = {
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

    this.createArtPlane();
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

  createArtPlane() {
    const THREE = this.context.three;

    if (!this.inputs.url) return;
    const url = mediaReadUrl(this.inputs.url);
    const texture = new THREE.TextureLoader().load(url, (map: THREE.Texture) => {
      const { width, height } = map.image;
      if (!this.context.renderer.capabilities.isWebGL2 &&
          (!THREE.MathUtils.isPowerOfTwo(width) || !THREE.MathUtils.isPowerOfTwo(height))) {
        map.minFilter = THREE.LinearFilter;
        map.generateMipmaps = false;
      }
    });
    const geometry = new THREE.PlaneGeometry();
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      side: THREE.DoubleSide,
      transparent: true,
    });
    const plane = new THREE.Mesh(geometry, material);
    this.root.add(plane);
    this.plane = plane;
  }

  onDestroy() {
    this.plane?.material.map?.dispose();
    this.plane?.material.dispose();
    this.plane?.geometry.dispose();
  }

  onEvent(eventType: string, eventData: unknown) {
    if (eventType === ComponentInteractionType.CLICK) {
      this.notify(ComponentInteractionType.CLICK, {
        node: this.context.root,
        type: SHAPE.ART,
      });
    }
  }
}

export const artImageType = "mp.artImage";
