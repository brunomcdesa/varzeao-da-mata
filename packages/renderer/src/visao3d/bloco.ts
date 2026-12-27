/** Peças paradas do cenário da Visão 3D, juntas numa malha só. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DEGRAUS } from './boneco.js';

/** Junta peças paradas numa malha só, com a cor em cada vértice. */
export class Bloco {
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly m = new THREE.Matrix4();
  por(base: THREE.BufferGeometry, cor: string, x: number, y: number, z: number, o: { escala?: [number, number, number]; giro?: [number, number, number] } = {}): void {
    const g = base.index ? base.toNonIndexed() : base.clone();
    g.deleteAttribute('uv');
    this.m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.giro ?? [0, 0, 0]))), new THREE.Vector3(...(o.escala ?? [1, 1, 1])));
    g.applyMatrix4(this.m);
    const c = new THREE.Color(cor);
    const cores = new Float32Array(g.getAttribute('position').count * 3);
    for (let i = 0; i < cores.length; i += 3) cores.set([c.r, c.g, c.b], i);
    g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    this.geos.push(g);
  }
  caixa(w: number, h: number, d: number, cor: string, x: number, y: number, z: number, giro: [number, number, number] = [0, 0, 0]): void {
    this.por(CAIXA, cor, x, y, z, { escala: [w, h, d], giro });
  }
  fechar(): THREE.Mesh {
    const m = new THREE.Mesh(mergeGeometries(this.geos)!, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: DEGRAUS }));
    for (const g of this.geos) g.dispose();
    m.matrixAutoUpdate = false;
    return m;
  }
}
const CAIXA = new THREE.BoxGeometry(1, 1, 1);
