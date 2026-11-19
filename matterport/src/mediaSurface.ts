import type { MpSdk } from "bundle/sdk";
import type * as THREE from "three";
import type { IScene } from "./interfaces";
import { getModelRoot, ModelAttachment } from "./components/matterport/sdk-components/MediaAttachment";

const radiansToDegrees = 180 / Math.PI;
const surfaceOffset = 0.02;

function visibleFace(hit: THREE.Intersection) {
  if (!hit.face) return false;
  const mesh = hit.object as THREE.Mesh;
  const material = Array.isArray(mesh.material) ? mesh.material[hit.face.materialIndex] : mesh.material;
  if (!material?.visible || (material.transparent && material.opacity === 0)) return false;
  for (let object: THREE.Object3D | null = mesh; object; object = object.parent) {
    if (!object.visible) return false;
  }
  return true;
}

export function createMediaSurfacePicker(scene: IScene, context: MpSdk.Scene.IComponentContext) {
  const three = context.three;
  const targets = scene.getObjects().flatMap(node =>
    Array.from(node.componentIterator(), (component, componentIndex) => ({ node, component, componentIndex }))
      .filter(({ component }) => component.componentType === "mp.shape" || component.componentType === "mp.chair")
  );
  const raycaster = new three.Raycaster();
  const ndc = new three.Vector2();
  const scanPoint = new three.Vector3();
  const projected = new three.Vector3();
  const normal = new three.Vector3();
  const normalMatrix = new three.Matrix3();
  const meshMatrix = new three.Matrix4();
  const bounds = new WeakMap<THREE.Object3D, { world: THREE.Matrix4; box: THREE.Box3 }>();
  const hits: THREE.Intersection[] = [];

  return (pointer: { x: number; y: number } | null, scan: MpSdk.Pointer.Intersection | null) => {
    const camera = context.camera;
    const hasScan = scan?.object === "intersectedobject.model" &&
      Number.isFinite(scan.position.x) && Number.isFinite(scan.position.y) && Number.isFinite(scan.position.z);
    if (hasScan && scan) {
      scanPoint.set(scan.position.x, scan.position.y, scan.position.z);
      projected.copy(scanPoint).project(camera);
    }
    if (!pointer && !hasScan) return null;
    ndc.set(pointer?.x ?? projected.x, pointer?.y ?? projected.y);
    // Input and scan observables arrive independently. Ignore a stale wall hit.
    const canvas = context.renderer.domElement;
    if (hasScan && (Math.abs(projected.x - ndc.x) * canvas.clientWidth > 8 ||
      Math.abs(projected.y - ndc.y) * canvas.clientHeight > 8)) return null;

    raycaster.setFromCamera(ndc, camera);
    raycaster.layers.mask = camera.layers.mask;
    raycaster.far = hasScan ? raycaster.ray.origin.distanceTo(scanPoint) + 0.001 : Infinity;
    let attachment: ModelAttachment | null = null;
    let closest: THREE.Intersection | null = null;
    for (const { node, component, componentIndex } of targets) {
      const root = getModelRoot(component);
      if (!root) continue;
      // Skip whole furniture instances, including large groups of chair meshes.
      root.updateWorldMatrix(true, false);
      let cached = bounds.get(root);
      if (!cached || !cached.world.equals(root.matrixWorld)) {
        cached = { world: root.matrixWorld.clone(), box: new three.Box3().setFromObject(root) };
        bounds.set(root, cached);
      }
      if (!raycaster.ray.intersectsBox(cached.box)) continue;
      hits.length = 0;
      const hit = raycaster.intersectObject(root, true, hits).find(visibleFace);
      if (!hit) continue;
      closest = hit;
      raycaster.far = hit.distance;
      attachment = { nodeId: node.id, componentIndex, inverseWorld: root.matrixWorld.clone().invert().toArray() };
    }

    let point = scanPoint;
    if (closest?.face) {
      point = closest.point;
      meshMatrix.copy(closest.object.matrixWorld);
      if (closest.instanceId !== undefined) {
        (closest.object as THREE.InstancedMesh).getMatrixAt(closest.instanceId, meshMatrix);
        meshMatrix.premultiply(closest.object.matrixWorld);
      }
      normal.copy(closest.face.normal).applyNormalMatrix(normalMatrix.getNormalMatrix(meshMatrix));
      if (!normal.lengthSq()) return null;
      if (normal.dot(raycaster.ray.direction) > 0) normal.negate();
    } else {
      if (!hasScan || !scan) return null;
      const n = scan.normal;
      const length = Math.hypot(n.x, n.z);
      if (!Number.isFinite(length) || !Number.isFinite(n.y) || length < 0.5 || Math.abs(n.y) > 0.5) return null;
      normal.set(n.x / length, 0, n.z / length);
    }
    const yaw = Math.hypot(normal.x, normal.z) > 1e-6 ? Math.atan2(normal.x, normal.z)
      : Math.atan2(-raycaster.ray.direction.x, -raycaster.ray.direction.z);
    return {
      x: point.x + normal.x * surfaceOffset,
      y: point.y + normal.y * surfaceOffset,
      z: point.z + normal.z * surfaceOffset,
      rotation: (yaw * radiansToDegrees + 360) % 360,
      pitch: -Math.asin(Math.max(-1, Math.min(1, normal.y))) * radiansToDegrees,
      attachment,
    };
  };
}
