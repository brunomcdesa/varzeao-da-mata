import { beforeAll, describe, expect, it, vi } from 'vitest';
import { escalacaoProvavelT4, forcaDaEscalacao, habilidadesDoPerfilT4, type Posicao } from '@liga/shared';
import { POSICOES_EM_ORDEM, pluralDaPosicao, posicoesDaTemporada } from '../src/ui.js';

// A página lê o <meta> do documento ao carregar: um documento mínimo basta para o teste.
let barrasDeHabilidade: typeof import('../src/paginas/jogadores.js').barrasDeHabilidade;
let habilidadesDaPosicao: typeof import('../src/paginas/jogadores.js').habilidadesDaPosicao;
beforeAll(async () => {
  vi.stubGlobal('document', { querySelector: () => null, documentElement: { dataset: {} } });
  ({ barrasDeHabilidade, habilidadesDaPosicao } = await import('../src/paginas/jogadores.js'));
});

describe('Posições do onze no site (T4, ADR-0148)', () => {
  it('a lista de Posições é de 4 até a T3 e de 7 com 11 em campo', () => {
    expect(posicoesDaTemporada(false)).toEqual(POSICOES_EM_ORDEM);
    expect(posicoesDaTemporada(true)).toEqual(['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA']);
  });

  it('o plural do lateral é laterais', () => {
    expect(pluralDaPosicao('LAT')).toBe('Laterais');
    expect(pluralDaPosicao('PON')).toBe('Pontas');
  });

  it('lateral, volante e ponta mostram Habilidades da Posição, com Cruzamento, Velocidade e Marcação', () => {
    for (const p of ['LAT', 'VOL', 'PON'] as const) {
      const h = habilidadesDoPerfilT4(p, 60);
      const ids = habilidadesDaPosicao(p, h);
      expect(ids.length).toBeGreaterThan(2);
      const html = barrasDeHabilidade(p, h as never, undefined, true).toString();
      for (const id of ids) expect(html).toContain(`>${id}<`);
    }
    expect(habilidadesDaPosicao('LAT', habilidadesDoPerfilT4('LAT', 60))).toContain('CRU');
  });

  it('na tela do Jogador mostra todas as Habilidades; no card pequeno, só as da Posição', () => {
    const h = habilidadesDoPerfilT4('VOL', 60);
    const cheio = barrasDeHabilidade('VOL', h as never, undefined, true).toString();
    for (const id of Object.keys(h)) expect(cheio).toContain(`>${id}<`);
    expect(barrasDeHabilidade('VOL', h as never).toString()).not.toContain('>FIN<');
  });

  it('quem ainda tem as 5 Habilidades de antes (ZAG da T3) segue com os pesos antigos', () => {
    const ids = habilidadesDaPosicao('ZAG', { FIN: 40, PAS: 50, DRI: 40, DEF: 70, GOL: 10 });
    expect(ids[0]).toBe('DEF');
  });
});

describe('Escalação provável de 11 (T4, ADR-0148)', () => {
  const jogador = (id: string, posicao: Posicao, ovr: number, jogos = 0) => ({ id, posicao, ovr, jogos, inscritoEm: `2026-12-0${id}` });

  it('põe 11 lugares na 4-4-2 (2 meias e 2 pontas, sem volante), cobre a vaga sem ninguém com o vizinho e deixa a Base onde não há ninguém', () => {
    const elenco = [jogador('1', 'GOL', 60), jogador('2', 'ZAG', 60), jogador('3', 'ZAG', 61), jogador('4', 'LAT', 62), jogador('5', 'MEI', 63), jogador('6', 'ATA', 64)];
    const lugares = escalacaoProvavelT4(elenco);
    expect(lugares).toHaveLength(11);
    // Falta o 2º lateral: o zagueiro que sobrou não existe, então fica a Base.
    expect(lugares.filter((l) => l.posicao === 'LAT').map((l) => l.jogador?.id ?? null)).toEqual(['4', null]);
    expect(lugares.filter((l) => l.posicao === 'ATA').map((l) => l.jogador?.id ?? null)).toEqual(['6', null]);
    expect(lugares.filter((l) => l.posicao === 'PON')).toHaveLength(2);
    expect(lugares.some((l) => l.posicao === 'VOL')).toBe(false);
  });

  it('o rodízio vale (quem jogou menos entra) e o fixado passa na frente', () => {
    const elenco = [jogador('1', 'MEI', 60, 5), jogador('2', 'MEI', 61, 1), jogador('3', 'MEI', 62, 3)];
    const sem = escalacaoProvavelT4(elenco).filter((l) => l.posicao === 'MEI').map((l) => l.jogador?.id);
    expect(sem).toEqual(['2', '3']);
    const com = escalacaoProvavelT4(elenco, null, null, ['1']).filter((l) => l.posicao === 'MEI').map((l) => l.jogador?.id);
    expect(com[0]).toBe('1');
  });

  it('a Força soma laterais e zagueiros na Defesa e pontas no Ataque', () => {
    const f = forcaDaEscalacao([{ posicao: 'GOL', ovr: 60 }, { posicao: 'LAT', ovr: 80 }, { posicao: 'PON', ovr: 70 }, { posicao: 'ATA', ovr: 90 }]);
    expect(f.defesa).toBe(70);
    expect(f.ataque).toBe(80);
  });
});
