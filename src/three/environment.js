import * as THREE from 'three';

/**
 * Estúdio fotográfico virtual: caixas de luz emissivas (softboxes) que geram
 * reflexos realistas nos materiais brilhantes — sem depender de HDR externo.
 */
export function createStudioEnvironment(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d0e10);
  const geo = new THREE.PlaneGeometry(1, 1);
  const panels = [];

  const panel = (w, h, color, k, pos) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(k),
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(w, h, 1);
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    scene.add(m);
    panels.push(m);
  };

  // luz de estúdio neutra (branca), como numa foto de produto
  panel(11, 3.5, 0xffffff, 2.4, [0, 9, 1.5]); // softbox superior
  panel(2.6, 10, 0xf3f6f9, 1.7, [-10, 2, -3]); // tira branca (contraluz)
  panel(2.2, 10, 0xeef1f5, 1.4, [10, 2, -1]); // tira branca lateral
  panel(7, 3, 0xfff8f0, 1.0, [3, 3, 11]); // rebatedor frontal
  panel(18, 1.4, 0x2b2c2f, 1.0, [0, -2.5, -11]); // horizonte grafite

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(scene, 0.03);
  pmrem.dispose();
  geo.dispose();
  panels.forEach((p) => p.material.dispose());
  return rt.texture;
}
