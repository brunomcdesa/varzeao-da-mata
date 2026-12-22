import { describe, expect, it } from 'vitest';
import { habilidadesDoPerfil, type EscalacaoPublica, type Posicao, type TimeId } from '@liga/shared';
import { simularPartida } from '@liga/sim';
import { timelineDaPartida } from '../src/partidaPublica.js';
import { nomesNaTela } from '../src/porCimaDo3D.js';
import { cameraEm, viradas } from '../src/visao3d/camera.js';
import { Gestos, poseDoGesto } from '../src/visao3d/gestos.js';
import { Ritmo } from '../src/visao3d/ritmo.js';

const ORDEM: Posicao[] = ['GOL', 'ZAG', 'ZAG', 'MEI', 'MEI', 'ATA', 'ATA'];
const pub = (time: TimeId, ovr: number): EscalacaoPublica =>
  ({ time, jogadores: ORDEM.map((posicao, i) => ({ lugar: i, jogadorId: `${time}-${i}`, posicao, ovr, habilidades: habilidadesDoPerfil(posicao, ovr) })) }) as unknown as EscalacaoPublica;
const partida = (seed: number) => {
  const escalacoes = { mandante: pub('PRE', 74), visitante: pub('JAC', 70) };
  const lado = (l: 'mandante' | 'visitante') => ({ time: escalacoes[l].time, jogadores: escalacoes[l].jogadores as never });
  return timelineDaPartida({ resultado: simularPartida({ mandante: lado('mandante'), visitante: lado('visitante'), seed, fase: 'LIGA' }), escalacoes })!;
};
const tls = [1, 2, 3].map(partida);

describe('Visão 3D: câmera', () => {
  it('nunca corta: entre dois quadros a câmera anda pouco, mesmo quando o ataque muda de lado', () => {
    for (const tl of tls) {
      expect(viradas(tl).length).toBeGreaterThan(1);
      let antes = cameraEm(tl, 0, { semMovimento: false });
      let maior = 0;
      for (let t = 2 / 3; t <= tl.duracaoDoJogo; t += 2 / 3) {
        const c = cameraEm(tl, t);
        for (const n of [...c.pos, ...c.alvo, c.sobe]) expect(Number.isFinite(n)).toBe(true);
        maior = Math.max(maior, Math.hypot(...c.pos.map((x, i) => x - antes.pos[i]!)));
        antes = c;
      }
      expect(maior).toBeLessThan(2);
    }
  });

  it('quem pede menos movimento não tem aproximação no gol', () => {
    const tl = tls.find((x) => x.janelas.some((j) => j.lance.tipo === 'GOL'))!;
    const j = tl.janelas.find((x) => x.lance.tipo === 'GOL')!;
    const dist = (semMovimento: boolean) => {
      const c = cameraEm(tl, j.resolucao + 10, { semMovimento });
      return Math.hypot(...c.pos.map((x, i) => x - c.alvo[i]!));
    };
    expect(dist(true)).toBeGreaterThan(dist(false));
  });
});

describe('Visão 3D: gestos', () => {
  it('o goleiro só voa depois de a bola sair do pé de quem chuta', () => {
    let voos = 0;
    for (const tl of tls) {
      const acoes = tl.acoesPerto(tl.duracaoDoJogo / 2, tl.duracaoDoJogo);
      for (const a of acoes) {
        if (a.acao !== 'MERGULHO' || tl.escalacoes[a.slot.lado].jogadores[a.slot.indice]?.posicao !== 'GOL') continue;
        const chute = acoes.find((x) => x.acao === 'CHUTE' && x.slot.lado !== a.slot.lado && x.sai !== undefined && Math.abs(x.sai - a.inicio) < 20);
        const g = new Gestos(tl).em(a.fim).get(`${a.slot.lado}${a.slot.indice}`);
        if (!chute || g?.tipo !== 'DEFESA') continue;
        voos++;
        expect(g.contato).toBeGreaterThanOrEqual(chute.sai!);
        expect(Math.abs(g.lado)).toBe(1);
        expect(poseDoGesto(g, g.contato)?.peso).toBe(1);
      }
    }
    expect(voos).toBeGreaterThan(0);
  });
});

describe('Visão 3D: ritmo', () => {
  const rodar = (r: Ritmo, ms: number, n: number) => Array.from({ length: n }, () => r.quadro(ms)).filter(Boolean);
  it('a 30 quadros por segundo fica como está', () => {
    const r = new Ritmo();
    expect(rodar(r, 33, 600)).toEqual([]);
    expect(r.qualidade).toBe('ALTA');
  });
  it('travando, baixa um degrau por vez e depois volta ao 2D', () => {
    expect(rodar(new Ritmo(), 80, 330)).toEqual(['BAIXOU', 'BAIXOU', 'DESISTE']);
  });
  it('aba escondida não conta como lentidão', () => {
    const r = new Ritmo();
    for (let i = 0; i < 400; i++) expect(r.quadro(i % 50 === 49 ? 5000 : 80)).toBeNull();
  });
});

describe('Visão 3D: nomes', () => {
  const tl = tls[0]!;
  const e = tl.estado(tl.janelas[0]!.inicio + 5);
  it('separados, aparecem todos; ao longe, menores', () => {
    const nomes = nomesNaTela(e, (p) => ({ x: 0, y: e.jogadores.indexOf(p as never) / 20, escala: 0.8, visivel: true }), () => 3);
    expect(nomes.length).toBe(e.jogadores.length);
    expect(nomes[0]!.tamanho).toBeLessThan(6.5);
  });
  it('quando se cruzam, fica o de quem está mais perto da bola, ou o de quem é seguido', () => {
    const juntos = () => ({ x: 0.5, y: 0.5, escala: 1, visivel: true });
    const d = (j: (typeof e.jogadores)[number]) => Math.hypot((j.pos.x - e.bola.x) * 0.585, j.pos.y - e.bola.y);
    const perto = [...e.jogadores].sort((a, b) => d(a) - d(b));
    expect(nomesNaTela(e, juntos, () => 3).map((n) => n.j)).toEqual([perto[0]]);
    expect(nomesNaTela(e, juntos, () => 3, perto.at(-1)).map((n) => n.j)).toEqual([perto.at(-1)]);
  });
});
