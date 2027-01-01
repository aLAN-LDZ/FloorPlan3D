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

function placed(o: THREE.Mesh, matrix: THREE.Matrix4, tinted: boolean) {
  const geometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
  for (const name of Object.keys(geometry.attributes)) {
    if (!(tinted ? ["position", "normal"] : ["position", "normal", "uv"]).includes(name)) geometry.deleteAttribute(name)
  }
  if (tinted) {
    const { color } = o.material as THREE.MeshPhysicalMaterial
    const tints = new Float32Array(geometry.getAttribute("position").count * 3)
    for (let i = 0; i < tints.length; i += 3) color.toArray(tints, i)
    geometry.setAttribute("color", new THREE.BufferAttribute(tints, 3))
  }
  return geometry.applyMatrix4(matrix)
}

/** Jeden materiał dla wielu kolorów: kolor trafia do wierzchołków. `null` = ten materiał zostaje osobno. */
export type Blend = (material: THREE.Material) => THREE.Material | null

export function fuse(root: THREE.Object3D, moving: readonly THREE.Object3D[] = [], blend?: Blend) {
  root.updateWorldMatrix(true, true)
  const toRoot = root.matrixWorld.clone().invert()
  const alike = new Map<string, THREE.Mesh[]>()
  const shared = new Map<string, THREE.Material>()
  const visit = (o: THREE.Object3D) => {
    if (!o.visible || moving.includes(o)) return
    o.children.forEach(visit)
    if (o === root || !(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || Array.isArray(o.material) || o.material.transparent) return
    if (o.matrixWorld.determinant() * root.matrixWorld.determinant() < 0) return
    const one = o.geometry.hasAttribute("normal") ? blend?.(o.material) : null
    const key = [one ? `blend ${one.uuid}` : lookOf(o.material), o.castShadow, o.receiveShadow].join()
    if (one) shared.set(key, one)
    alike.set(key, [...(alike.get(key) ?? []), o])
  }
  visit(root)
  for (const [key, meshes] of alike) {
    if (meshes.length < 2) continue
    const [first] = meshes as [THREE.Mesh]
    const one = shared.get(key)
    const parts = meshes.map((o) => placed(o, toRoot.clone().multiply(o.matrixWorld), !!one))
    const whole = new THREE.Mesh(mergeGeometries(parts)!, one ?? first.material)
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
