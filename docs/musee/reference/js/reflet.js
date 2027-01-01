// Reflet doux du parquet : la salle est redessinée en miroir dans une petite image, puis floutée.
import * as THREE from 'three';

export function creerReflet() {
  const cible = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cam = new THREE.PerspectiveCamera();
  const uniformes = { uReflet: { value: cible.texture }, uMatReflet: { value: new THREE.Matrix4() } };
  const biais = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const q = new THREE.Vector3(), v = new THREE.Vector3();
  return {
    uniformes,
    taille(l, h, echelle) { cible.setSize(Math.max(64, Math.round(l * echelle)), Math.max(64, Math.round(h * echelle))); },
    rendre(renderer, scene, camera, caches) {
      camera.updateMatrixWorld();
      camera.getWorldPosition(q); camera.getWorldDirection(v);
      cam.position.set(q.x, -q.y, q.z);
      cam.up.set(0, 1, 0).applyQuaternion(camera.quaternion); cam.up.y *= -1;
      cam.lookAt(q.x + v.x, -q.y - v.y, q.z + v.z);
      cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      cam.updateMatrixWorld();
      uniformes.uMatReflet.value.copy(biais).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      caches.forEach((o) => { o.visible = false; });
      renderer.setRenderTarget(cible); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
      caches.forEach((o) => { o.visible = true; });
    },
  };
}
