import type { EstadoQuadro } from '../timeline.js';
import { FUNDO, mundoX, mundoZ, suave } from './medidas.js';
import type { Gesto } from './gestos.js';

/** Quem está no carrinho ou num drible fica rente a quem tem a bola. */
const RENTE: ReadonlySet<Gesto['tipo']> = new Set(['CARRINHO', 'TOQUINHO', 'CAVADINHA', 'ELASTICO', 'CANETADO', 'ENCOBERTO']);
/** Distância mínima entre dois bonecos. */
export const CORPO = 1.35;
/** E o que se soma a ela em volta de quem está com a bola. */
const EM_VOLTA_DA_BOLA = 0.75;

/**
 * Onde cada Jogador é desenhado (x, z), sem um boneco dentro do outro. `desvios` guarda, de um quadro para o outro, quanto
 * cada um está fora do lugar da Timeline; `k` (0 a 1) é quanto do caminho ele anda neste quadro.
 */
export function semEncostar(e: EstadoQuadro, gestos: Map<string, Gesto>, desvios: Map<string, Float32Array>, k: number): Float32Array {
  const n = e.jogadores.length;
  const p = new Float32Array(n * 2);
  const firme = new Float32Array(n);
  const naBola = new Float32Array(n);
  const dividida = new Float32Array(n);
  e.jogadores.forEach((j, i) => {
    p[i * 2] = mundoX(j.pos);
    p[i * 2 + 1] = mundoZ(j.pos);
    const daBola = Math.hypot(mundoX(e.bola) - p[i * 2]!, mundoZ(e.bola) - p[i * 2 + 1]!);
    const gesto = gestos.get(`${j.slot.lado}${j.slot.indice}`);
    naBola[i] = 1 - suave((daBola - 0.6) / 0.8);
    firme[i] = 0.15 + (gesto ? 1.5 : 0) + 6 * naBola[i]!;
    dividida[i] = gesto && RENTE.has(gesto.tipo) ? 1 : 0;
  });
  const base = p.slice();
  for (let vez = 0; vez < 4; vez++)
    for (let a = 0; a < n; a++)
      for (let b = a + 1; b < n; b++) {
        let [dx, dz] = [p[b * 2]! - p[a * 2]!, p[b * 2 + 1]! - p[a * 2 + 1]!];
        let d = Math.hypot(dx, dz);
        // Em volta de quem está com a bola o espaço é maior, menos para quem dá o carrinho.
        const minimo = (e.penaltis ? 0.95 : CORPO) + (e.penaltis || dividida[a] || dividida[b] ? 0 : EM_VOLTA_DA_BOLA * Math.max(naBola[a]!, naBola[b]!));
        if (d >= minimo) continue;
        if (d < 0.02) [dx, dz, d] = [0.02, 0, 0.02];
        const falta = (minimo - d) / d;
        const deA = firme[b]! / (firme[a]! + firme[b]!);
        p[a * 2]! -= dx * falta * deA;
        p[a * 2 + 1]! -= dz * falta * deA;
        p[b * 2]! += dx * falta * (1 - deA);
        p[b * 2 + 1]! += dz * falta * (1 - deA);
      }
  // O passo para o lado é aos poucos: quem chega ou sai de perto da bola não pula de lugar.
  e.jogadores.forEach((j, i) => {
    const chave = `${j.slot.lado}${j.slot.indice}${j.saindo ? 's' : ''}`;
    let d = desvios.get(chave);
    if (!d) desvios.set(chave, (d = new Float32Array([p[i * 2]! - base[i * 2]!, p[i * 2 + 1]! - base[i * 2 + 1]!])));
    for (const x of [0, 1]) {
      d[x]! += (p[i * 2 + x]! - base[i * 2 + x]! - d[x]!) * k;
      p[i * 2 + x] = base[i * 2 + x]! + d[x]!;
    }
  });
  return p;
}

const LONGE_DO_GOL = 7;
/** O Juiz não entra na frente do goleiro: perto do gol ele fica mais para fora, sem pular de lugar. */
export function foraDaArea(x: number, z: number): { x: number; z: number } {
  const gol = Math.sign(z) * (FUNDO + 1);
  const [dx, dz] = [x, z - gol];
  const d = Math.hypot(dx, dz);
  if (d >= LONGE_DO_GOL * 2 || d < 0.01) return { x, z };
  const f = (LONGE_DO_GOL + d / 2) / d;
  return { x: dx * f, z: gol + dz * f };
}
