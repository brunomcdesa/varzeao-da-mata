/**
 * O gol de novo, na Visão 3D: enquanto o lance acontece, uma segunda câmera, baixa e do lado do gol, guarda
 * os quadros numa folha só; na comemoração eles passam devagar numa janelinha, sem tapar quem marcou.
 * Quem pulou na barra direto para depois do gol não tem o que rever: a janelinha não aparece.
 */
import * as THREE from 'three';
import { FUNDO, MEIO_GOL, limitar, suave } from './medidas.js';

/** Quadro guardado, em pixels, e a folha onde eles ficam. */
const [W, H, COLUNAS, LINHAS] = [288, 216, 7, 7];
/** Quando grava e quando passa, em s de Ao Vivo a partir do gol. */
export const GRAVA = { de: -0.95, ate: 0.6 } as const;
export const PASSA = { de: 1.15, ate: 3.45 } as const;
const QUADROS = COLUNAS * LINHAS - 1;
const PASSO = (GRAVA.ate - GRAVA.de) / (QUADROS - 1);
/** Quantos quadros precisam existir para valer a pena mostrar. */
const MINIMO = QUADROS * 0.3;

/** Que ponto do lance aparece `s` depois do gol: devagar, e mais devagar ainda quando a bola entra. */
export const pontoDoRepeteco = (s: number): number => {
  const f = limitar((s - PASSA.de - 0.15) / (PASSA.ate - PASSA.de - 0.4));
  const naBola = -GRAVA.de / (GRAVA.ate - GRAVA.de);
  const g = f < 0.5 ? (f / 0.5) * (naBola - 0.08) : naBola - 0.08 + ((f - 0.5) / 0.5) * (1.08 - naBola);
  return GRAVA.de + limitar(g) * (GRAVA.ate - GRAVA.de);
};

/** Quanto da janelinha está aberto (0 a 1). */
export const aberturaDoRepeteco = (s: number): number => suave((s - PASSA.de) / 0.22) * (1 - suave((s - PASSA.ate + 0.22) / 0.22));

export class Repeteco {
  private folha: THREE.WebGLRenderTarget | null = null;
  private readonly camera = new THREE.PerspectiveCamera(42, W / H, 0.5, 165);
  private readonly cena = new THREE.Scene();
  private readonly plana = new THREE.OrthographicCamera(0, 9, 16, 0, -1, 1);
  private readonly janela = new THREE.Group();
  private readonly quadro: THREE.ShaderMaterial;
  private gol: number | null = null;
  private readonly tem = new Set<number>();

  constructor() {
    this.quadro = new THREE.ShaderMaterial({
      uniforms: { folha: { value: null }, a: { value: new THREE.Vector2() }, b: { value: new THREE.Vector2() }, f: { value: 0 } },
      vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D folha; uniform vec2 a; uniform vec2 b; uniform float f; varying vec2 q;
        void main() {
          vec2 p = (q * 0.99 + 0.005) / vec2(${COLUNAS}.0, ${LINHAS}.0);
          gl_FragColor = vec4(mix(texture2D(folha, a + p).rgb, texture2D(folha, b + p).rgb, f), 1.0);
          #include <colorspace_fragment>
        }`,
      depthTest: false,
    });
    // Moldura de madeira com a plaquinha, como as do placar.
    const c = document.createElement('canvas');
    [c.width, c.height] = [336, 288];
    const g = c.getContext('2d')!;
    const caixa = (x: number, y: number, w: number, h: number, cor: string) => {
      g.fillStyle = cor;
      g.fillRect(x, y, w, h);
    };
    caixa(0, 0, 336, 288, '#2a1a0e');
    caixa(6, 6, 324, 276, '#7a4a2a');
    caixa(6, 6, 324, 6, '#a56a3c');
    caixa(6, 270, 324, 12, '#5a3620');
    caixa(18, 48, 300, 228, '#2a1a0e');
    g.font = '34px "Jersey 10"';
    g.textBaseline = 'middle';
    g.fillStyle = '#f4ead2';
    g.fillText('O GOL DE NOVO', 50, 30);
    caixa(20, 21, 16, 16, '#d8322a');
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const [lw, lh] = [3.35, 3.35 * (288 / 336)];
    const moldura = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), new THREE.MeshBasicMaterial({ map: t, depthTest: false }));
    const vidro = new THREE.Mesh(new THREE.PlaneGeometry(lw * (288 / 336), lh * (216 / 288)), this.quadro);
    vidro.position.y = -lh * 0.0625;
    vidro.renderOrder = 1;
    this.janela.add(moldura, vidro);
    this.cena.add(this.janela);
  }

  /** Guarda este quadro, se está perto de um gol. `s`: s de Ao Vivo desde o gol (negativo = antes); `z`: o gol. */
  gravar(r: THREE.WebGLRenderer, mundo: THREE.Scene, gol: number, s: number, z: number, bola: THREE.Vector3, deOnde: number): void {
    if (this.gol !== gol) {
      this.gol = gol;
      this.tem.clear();
    }
    const k = Math.round((s - GRAVA.de) / PASSO);
    if (k < 0 || k >= QUADROS || this.tem.has(k)) return;
    this.folha ??= new THREE.WebGLRenderTarget(W * COLUNAS, H * LINHAS, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: false });
    this.quadro.uniforms.folha!.value = this.folha.texture;
    this.tem.add(k);
    // Colada na trave, do outro lado de quem chutou e na altura do peito: a bola vem na direção da câmera e entra.
    const lado = deOnde > 0 ? -1 : 1;
    this.camera.position.set(lado * (MEIO_GOL + 1.7), 2.1, z * (FUNDO + 0.5));
    const perto = suave((s + 0.3) / 0.35);
    // De longe a lente fecha em quem chuta; com a bola chegando, abre para caber o gol.
    this.camera.fov = 21 + 23 * perto;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(bola.x * (1 - 0.55 * perto), 1 + bola.y * 0.3, bola.z * (1 - perto) + z * (FUNDO - 1.1) * perto);
    const [x, y] = [(k % COLUNAS) * W, Math.floor(k / COLUNAS) * H];
    const sombra = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    this.folha.viewport.set(x, y, W, H);
    this.folha.scissor.set(x, y, W, H);
    this.folha.scissorTest = true;
    r.setRenderTarget(this.folha);
    r.render(mundo, this.camera);
    r.setRenderTarget(null);
    r.shadowMap.autoUpdate = sombra;
  }

  /** Está na hora de rever este gol, e há o que mostrar? */
  aberto(gol: number, s: number): boolean {
    return this.gol === gol && this.tem.size >= MINIMO && s > PASSA.de && s < PASSA.ate;
  }

  /** Por cima do quadro pronto, embaixo do placar, à esquerda. */
  passar(r: THREE.WebGLRenderer, s: number): void {
    const k = limitar((pontoDoRepeteco(s) - GRAVA.de) / PASSO, 0, QUADROS - 1);
    const a = this.achar(Math.floor(k), -1);
    const b = this.achar(Math.floor(k) + 1, 1);
    const { uniforms: u } = this.quadro;
    (u.a!.value as THREE.Vector2).set((a % COLUNAS) / COLUNAS, Math.floor(a / COLUNAS) / LINHAS);
    (u.b!.value as THREE.Vector2).set((b % COLUNAS) / COLUNAS, Math.floor(b / COLUNAS) / LINHAS);
    u.f!.value = b > a ? limitar((k - a) / (b - a)) : 0;
    const abre = aberturaDoRepeteco(s);
    this.janela.position.set(1.86 - 4 * (1 - abre), 12.2, 0);
    const limpa = r.autoClear;
    r.autoClear = false;
    r.render(this.cena, this.plana);
    r.autoClear = limpa;
  }

  /** O quadro guardado mais perto de `k`, indo para um lado e, se não houver, para o outro. */
  private achar(k: number, vai: 1 | -1): number {
    for (const d of [vai, -vai]) for (let q = k; q >= 0 && q < QUADROS; q += d) if (this.tem.has(q)) return q;
    return [...this.tem][0] ?? 0;
  }

  destruir(): void {
    this.folha?.dispose();
    this.janela.traverse((x) => {
      const m = x as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (m.material as THREE.MeshBasicMaterial).map?.dispose();
      (m.material as THREE.Material).dispose();
    });
  }
}
