import type { MpSdk } from "bundle/sdk";
import type * as THREE from "three";

export type ModelAttachment = {
  nodeId: string;
  componentIndex: number;
  // Inverse world transform of this model instance when the media was placed.
  inverseWorld: number[];
};

export type ResolveModelComponent = (attachment: ModelAttachment) => MpSdk.Scene.IComponent | undefined;

export function getModelRoot(component?: MpSdk.Scene.IComponent) {
  // Both components put the transformed GLTF clone directly inside their output.
  if (component?.componentType === "mp.shape" || component?.componentType === "mp.chair") {
    const container = component.outputs.objectRoot;
    // Stopping an SDK node detaches the parent of its component's output.
    if (container?.parent?.parent) return container.children[0];
  }
}

export class MediaAttachmentTransform {
  private attachment?: ModelAttachment;
  private target?: MpSdk.Scene.IComponent;
  private inverse?: THREE.Matrix4;

  constructor(private resolve: ResolveModelComponent) {}

  update(root: THREE.Object3D, attachment: ModelAttachment | null) {
    if (!attachment) {
      // A free media node's visibility is controlled by the placement preview.
      if (!root.matrixAutoUpdate) {
        root.matrix.identity();
        root.matrixAutoUpdate = true;
        root.matrixWorldNeedsUpdate = true;
        root.visible = true;
      }
      return;
    }

    root.matrixAutoUpdate = false;
    if (this.attachment !== attachment) {
      this.attachment = attachment;
      this.target = undefined;
      this.inverse = Array.isArray(attachment.inverseWorld) && attachment.inverseWorld.length === 16 &&
        attachment.inverseWorld.every(Number.isFinite) ? root.matrix.clone().fromArray(attachment.inverseWorld) : undefined;
    }
    this.target ??= this.resolve(attachment);
    const model = getModelRoot(this.target);
    root.visible = !!model && !!this.inverse;
    if (!model) this.target = undefined;
    if (!model || !this.inverse) return;
    model.updateWorldMatrix(true, false);
    root.parent?.updateWorldMatrix(true, false);
    if (root.parent) root.matrix.copy(root.parent.matrixWorld).invert();
    else root.matrix.identity();
    root.matrix.multiply(model.matrixWorld).multiply(this.inverse);
    root.matrixWorldNeedsUpdate = true;
  }
}
