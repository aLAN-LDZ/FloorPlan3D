import * as THREE from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"

const BLACK = new THREE.Color(0)

function lookOf(m: THREE.Material) {
  if (!(m instanceof THREE.MeshPhysicalMaterial) || Object.hasOwn(m, "onBeforeCompile") || !m.emissive.equals(BLACK)) return m.uuid
  return [
    m.color.getHex(), m.roughness, m.metalness, m.clearcoat, m.clearcoatRoughness, m.bumpScale, m.side,
    m.map?.uuid, m.bumpMap?.uuid, m.emissiveMap?.uuid,
  ].join()
}

function placed(o: THREE.Mesh, matrix: THREE.Matrix4) {
  const geometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
  for (const name of Object.keys(geometry.attributes)) {
    if (!["position", "normal", "uv"].includes(name)) geometry.deleteAttribute(name)
  }
  return geometry.applyMatrix4(matrix)
}

export function fuse(root: THREE.Object3D, moving: readonly THREE.Object3D[] = []) {
  root.updateWorldMatrix(true, true)
  const toRoot = root.matrixWorld.clone().invert()
  const alike = new Map<string, THREE.Mesh[]>()
  const visit = (o: THREE.Object3D) => {
    if (!o.visible || moving.includes(o)) return
    o.children.forEach(visit)
    if (o === root || !(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || Array.isArray(o.material) || o.material.transparent) return
    if (o.matrixWorld.determinant() * root.matrixWorld.determinant() < 0) return
    const key = [lookOf(o.material), o.castShadow, o.receiveShadow].join()
    alike.set(key, [...(alike.get(key) ?? []), o])
  }
  visit(root)
  for (const meshes of alike.values()) {
    if (meshes.length < 2) continue
    const [first] = meshes as [THREE.Mesh]
    const parts = meshes.map((o) => placed(o, toRoot.clone().multiply(o.matrixWorld)))
    const whole = new THREE.Mesh(mergeGeometries(parts)!, first.material)
    whole.castShadow = first.castShadow
    whole.receiveShadow = first.receiveShadow
    for (const o of meshes) {
      if (o.children.length) {
        const holder = new THREE.Group()
        holder.position.copy(o.position)
        holder.quaternion.copy(o.quaternion)
        holder.scale.copy(o.scale)
        holder.add(...o.children)
        o.parent!.add(holder)
      }
      o.removeFromParent()
    }
    root.add(whole)
  }
}
