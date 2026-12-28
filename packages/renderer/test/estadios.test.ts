import { ESTADIOS, estadioDaPartida, habilidadesDoPerfil, type Escalacao, type Posicao, type TimeId, TIMES_DA_EXPANSAO, TIMES_FUNDADORES, TIMES_NOVOS } from '@liga/shared';
import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { simularPartida } from '@liga/sim';
import { dadosDosEstadios } from '../scripts/exemplosDaT5.js';
import { RoteiroDosEstadios, narracaoDosEstadios } from '../src/anuncioDosEstadios.js';
import { montarNarracao } from '../src/narracao.js';
import { Roteiro } from '../src/roteiro.js';
import { Timeline } from '../src/timeline.js';
import { LUGAR_DA_MARCA, marcaAosPoucos, marcaDoEstadio } from '../src/visao3d/marcaDoEstadio.js';

const TIMES = [...TIMES_FUNDADORES, ...TIMES_NOVOS, ...TIMES_DA_EXPANSAO];

describe('Estádios dos Times (ADR-0231)', () => {
  it('os 20 Times da T5 têm Estádio, com nome só dele e que cabe na placa', () => {
    expect(Object.keys(ESTADIOS).sort()).toEqual([...TIMES].sort());
    const nomes = Object.values(ESTADIOS).map((e) => e!.nome);
    expect(new Set(nomes).size).toBe(20);
    for (const n of nomes) expect(n.length, n).toBeLessThanOrEqual(20);
  });
  it.each(TIMES)('a Marca 3D de %s cabe no vão da torcida e no orçamento do celular', (time) => {
    const g = (marcaDoEstadio(time)!.children[0] as THREE.Mesh).geometry;
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    expect(Math.max(-min.x, max.x)).toBeLessThan(LUGAR_DA_MARCA.livre);
    expect(max.y).toBeLessThan(6.5);
    expect(g.index!.count / 3).toBeLessThan(40_000);
    expect([...g.getAttribute('position').array].every(Number.isFinite)).toBe(true);
  });
  it('Time guardado ainda não tem Marca', () => expect(marcaDoEstadio('QUA')).toBeNull());
  it('vale o do mandante só nos pontos corridos da T5 em diante; Copa, Amistoso e Mata-mata são no Campo do Varzeão', () => {
    const p = { temporada: 5, fase: 'LIGA', mandante: 'ONC' } as const;
    expect(estadioDaPartida(p)).toBe('ONC');
    expect(estadioDaPartida({ ...p, temporada: 4 })).toBeNull();
    expect(estadioDaPartida({ ...p, fase: 'MATA_MATA' })).toBeNull();
    expect(estadioDaPartida({ ...p, amistoso: true })).toBeNull();
    expect(estadioDaPartida({ ...p, copa: 'MUNDIAL' })).toBeNull();
    expect(estadioDaPartida({ ...p, mandante: 'QUA' })).toBeNull();
  });
  it('montada aos poucos, a Marca sai igual; parar no meio não entrega nada', async () => {
    const de = (m: THREE.Object3D) => [...(m.children[0] as THREE.Mesh).geometry.getAttribute('position').array];
    let parada = false;
    marcaAosPoucos('RAT', () => (parada = true))();
    const m = await new Promise<THREE.Group>((ok) => marcaAosPoucos('RAT', ok));
    expect(de(m)).toEqual(de(marcaDoEstadio('RAT')!));
    expect(parada).toBe(false);
  }, 60_000);
  it('o Narrador diz onde é o jogo na abertura, no Reels e no Ao Vivo', () => {
    const posicoes: Posicao[] = ['GOL', 'ZAG', 'ZAG', 'MEI', 'MEI', 'ATA', 'ATA'];
    const esc = (time: TimeId): Escalacao => ({ time, jogadores: posicoes.map((posicao, i) => ({ jogadorId: `${time}${i}`, posicao, ovr: 70, habilidades: habilidadesDoPerfil(posicao, 70) })) });
    const abertura = (visitante: TimeId, o: object) => {
      const e = { mandante: esc('ONC'), visitante: esc(visitante) };
      return montarNarracao(new Roteiro(new Timeline(simularPartida({ ...e, seed: 3, fase: 'LIGA' }), e)), undefined, o)[0]!.texto;
    };
    const { em, nome } = ESTADIOS.ONC!;
    for (const visitante of ['TAT', 'CAP'] as const) for (const aoVivo of [true, false]) {
      expect(abertura(visitante, { aoVivo, estadio: 'ONC' })).toContain(`${em} ${nome}`);
      expect(abertura(visitante, { aoVivo })).not.toContain(nome);
    }
  });
});

describe('Reels dos Estádios (ADR-0231)', () => {
  it('mostra e diz os 20 nomes e o dia da Rodada 1, dá o crédito e cabe em 90 s mesmo com a fala lenta', () => {
    const dados = dadosDosEstadios('2027-01-11');
    const falas = narracaoDosEstadios(new RoteiroDosEstadios(dados));
    const tudo = falas.map((f) => f.texto).join(' ');
    for (const e of Object.values(ESTADIOS)) expect(tudo).toContain(e!.nome);
    expect(tudo).toContain('Aranha Futebol Clube');
    expect(tudo).toContain('segunda, dia 11');
    expect(Object.keys(dados.fotos)).toHaveLength(21);
    const minimos = Object.fromEntries(falas.map((f) => [f.segmento!, { antes: 0.35 + f.texto.length / 13 }]));
    expect(new RoteiroDosEstadios(dados, minimos).duracao).toBeLessThan(90);
  });
});
