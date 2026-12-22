import { describe, expect, it } from 'vitest';
import { FORMACOES_T5, type FormacaoT4, type PosicaoT4, type TimeId } from '@liga/shared';
import { PARAMETROS_ONZE } from '../src/parametrosOnze.js';
import { notaOnze, ritmoDoOnze, simularPartidaT4 } from '../src/partidaT4.js';
import { VERSAO_SIM_T4, VERSAO_SIM_T5 } from '../src/parametros.js';
import type { EntradaPartidaT4, ResultadoPartidaT4 } from '../src/tiposT4.js';
import { escalacaoT4 } from './fabricasT4.js';
import { chanceDeVitoriaT4 } from '../src/chanceDeVitoria.js';

const neutra = { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' } as const;
const entrada = (seed: number, o: { a?: number; b?: number; fa?: FormacaoT4; fb?: FormacaoT4; fase?: 'LIGA' | 'MATA_MATA'; rival?: TimeId; t5?: boolean } = {}): EntradaPartidaT4 => {
  const fa = o.fa ?? '4-4-2', fb = o.fb ?? '4-4-2';
  return { mandante: escalacaoT4('CAP', o.a ?? 70, fa), visitante: escalacaoT4(o.rival ?? 'ONC', o.b ?? 70, fb, 'R'), seed, fase: o.fase ?? 'LIGA', formacao: { mandante: fa, visitante: fb }, postura: neutra, juiz: 'NORMAL', ...(o.t5 ? { regrasT5: true as const } : {}) };
};
const varias = (n: number, o: Parameters<typeof entrada>[1] = {}): ResultadoPartidaT4[] => Array.from({ length: n }, (_, i) => simularPartidaT4(entrada(i + 1, o)));
const media = (rs: ResultadoPartidaT4[], f: (r: ResultadoPartidaT4) => number) => rs.reduce((s, r) => s + f(r), 0) / rs.length;

const zero = { gols: 0, assistencias: 0, desarmes: 0, defesas: 0, golsSofridos: 0, bloqueios: 0, dribles: 0, corridas: 0, cruzamentos: 0, possesGanhas: 0, faltas: 0, amarelos: 0, expulso: false, penaltisPerdidos: 0, lances: 0 };

describe('Simulação com onze em campo (ADR-0160)', () => {
  const rs = varias(800);
  // Formação com volantes e pontas (a 4-4-2 clássica não tem volante), para Posições que ela não usa.
  const rs2 = varias(800, { fa: '4-2-3-1', fb: '4-2-3-1' });

  it('é determinística, marca a T4 e a Partida longa', () => {
    expect(simularPartidaT4(entrada(7))).toEqual(simularPartidaT4(entrada(7)));
    expect(rs[0]).toMatchObject({ versaoSim: VERSAO_SIM_T4, longa: true, onze: true });
  });

  it('exige 11 titulares', () => {
    const e = entrada(1);
    expect(() => simularPartidaT4({ ...e, mandante: { ...e.mandante, jogadores: e.mandante.jogadores.slice(0, 7) } })).toThrow(/7 titulares/);
  });

  it('as três rotas aparecem, com o Meio na frente; a média de gols fica perto da T3', () => {
    const conta = (rota: string) => media(rs, (r) => r.lances.filter((l) => l.rota === rota).length);
    const [meio, lado, lanc] = [conta('MEIO'), conta('LADO'), conta('LANCAMENTO')];
    expect(meio).toBeGreaterThan(lado);
    expect(lado).toBeGreaterThan(lanc);
    expect(lanc).toBeGreaterThan(2);
    // Num jogo comum: Capivara × Onça é Clássico, que tem mais lances (ADR-0193).
    const comuns = varias(1500, { rival: 'LOB' });
    const gols = media(comuns, (r) => r.gols.mandante + r.gols.visitante);
    expect(gols).toBeGreaterThan(3.1);
    expect(gols).toBeLessThan(3.9);
    expect(media(comuns, (r) => r.lances.filter((l) => l.tipo === 'FALTA').length)).toBeGreaterThan(1.6);
    expect(media(comuns, (r) => r.lances.filter((l) => l.tipo === 'FALTA').length)).toBeLessThan(2.5);
  });

  it('Lado tem corrida, cruzamento com cabeceio e corte; Lançamento tem corrida do atacante', () => {
    const todos = rs.flatMap((r) => r.lances);
    const doLado = todos.filter((l) => l.rota === 'LADO');
    expect(doLado.some((l) => l.cruzamento && l.tipo === 'GOL')).toBe(true);
    expect(doLado.some((l) => l.corte && l.tipo === 'GOL')).toBe(true);
    expect(doLado.filter((l) => l.corrida).every((l) => l.flanco)).toBe(true);
    expect(todos.filter((l) => l.rota === 'LANCAMENTO').some((l) => l.corrida?.venceu && l.tipo === 'GOL')).toBe(true);
  });

  it('com Pontas sai mais pelo Lado (4-3-3 e 4-4-2 contra o losango); no 3-5-2, mais Lançamento', () => {
    const lado = (f: FormacaoT4) => media(varias(300, { fa: f }), (r) => r.lances.filter((l) => l.ataque === 'mandante' && l.rota === 'LADO').length);
    const lanc = (f: FormacaoT4) => media(varias(300, { fa: f }), (r) => r.lances.filter((l) => l.ataque === 'mandante' && l.rota === 'LANCAMENTO').length);
    expect(lado('4-3-3')).toBeGreaterThan(lado('4-1-2-1-2'));
    expect(lado('4-4-2')).toBeGreaterThan(lado('4-1-2-1-2'));
    expect(lanc('3-5-2')).toBeGreaterThan(lanc('4-4-2'));
  });

  it('o volante marca o criador no Meio; sem volante (4-4-2), o zagueiro', () => {
    const doMeio = (rr: ResultadoPartidaT4[]) => rr.flatMap((r) => r.lances).filter((l) => l.rota === 'MEIO' && !l.contraAtaque);
    expect(doMeio(rs2).every((l) => l.volante)).toBe(true);
    expect(doMeio(rs).some((l) => l.volante)).toBe(false);
  });

  it('trocas só nas janelas (intervalo, 60 e 75), até 2 por janela e 5 por Time', () => {
    const subs = rs.flatMap((r) => r.substituicoes);
    expect(subs.length).toBeGreaterThan(0);
    expect(new Set(subs.map((s) => s.janela))).toEqual(new Set(['INTERVALO', 60, 75]));
    for (const r of rs) {
      for (const lado of ['mandante', 'visitante'] as const) {
        const doLado = r.substituicoes.filter((s) => s.lado === lado);
        expect(doLado.length).toBeLessThanOrEqual(5);
        for (const j of ['INTERVALO', 60, 75] as const) expect(doLado.filter((s) => s.janela === j).length).toBeLessThanOrEqual(2);
      }
    }
    // Quem sai e quem entra aparecem nos desempenhos.
    const r = rs.find((x) => x.substituicoes.length)!;
    expect(r.desempenhos.filter((d) => d.substituicao === 'SAIU').length).toBe(r.substituicoes.length);
    expect(r.desempenhos.filter((d) => d.substituicao === 'ENTROU').length).toBe(r.substituicoes.length);
  });

  it('Mata-mata empatado vai para os pênaltis e sempre tem vencedor', () => {
    const mm = varias(200, { fase: 'MATA_MATA' });
    expect(mm.every((r) => r.vencedor !== null)).toBe(true);
    expect(mm.some((r) => r.penaltis)).toBe(true);
  });

  it('a Habilidade só sobe, e cada Habilidade nova sobe com a sua ação', () => {
    const ds = rs2.flatMap((r) => r.desempenhos);
    expect(ds.every((d) => Object.values(d.deltaHabilidades).every((v) => v >= 0))).toBe(true);
    expect(ds.every((d) => d.deltaOvr >= 0)).toBe(true);
    const sobe = (pos: PosicaoT4, h: 'VEL' | 'CRU' | 'MAR') => ds.filter((d) => d.posicao === pos).reduce((s, d) => s + d.deltaHabilidades[h], 0);
    expect(sobe('LAT', 'VEL')).toBeGreaterThan(0);
    expect(sobe('LAT', 'CRU')).toBeGreaterThan(0);
    expect(sobe('VOL', 'MAR')).toBeGreaterThan(0);
  });

  it('a Nota média de cada Posição fica perto de 6 entre Times iguais', () => {
    const ds = rs2.flatMap((r) => r.desempenhos).filter((d) => !d.substituicao);
    for (const pos of ['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'ATA'] as const) {
      const l = ds.filter((d) => d.posicao === pos);
      const m = l.reduce((s, d) => s + d.nota, 0) / l.length;
      expect(m).toBeGreaterThan(5.4);
      // Atacante decide mais jogos: Nota média um pouco maior, em qualquer Formação.
      expect(m).toBeLessThan(pos === 'ATA' ? 7.5 : 6.6);
    }
  });

  it('quem faz 4 gols fica na frente de quem faz 2 e ganha muitas corridas (ADR-0188)', () => {
    // Os dois casos reais de 15/12/2026: antes davam 9,9 e 10,0.
    const atacante = notaOnze('ATA', 72, { ...zero, gols: 4, corridas: 1 }, 'vitoria');
    const ponta = notaOnze('PON', 70, { ...zero, gols: 2, dribles: 3, corridas: 5, cruzamentos: 1 }, 'vitoria');
    expect(atacante).toBe(10);
    expect(ponta).toBe(9.9);
    // O bônus só começa no 3º gol.
    const n = (gols: number) => notaOnze('ATA', 72, { ...zero, gols }, 'empate');
    expect(n(2) - n(1)).toBeCloseTo(1.2, 5);
    expect(n(3) - n(2)).toBeCloseTo(1.7, 5);
  });

  it('cartão e pênalti perdido baixam a Nota; o vermelho já inclui o 2º amarelo (ADR-0189)', () => {
    const n = (c: Partial<typeof zero>) => notaOnze('MEI', 65, { ...zero, gols: 1, ...c }, 'empate');
    expect(n({ amarelos: 1 })).toBeCloseTo(n({}) - 0.3, 5);
    expect(n({ expulso: true })).toBeCloseTo(n({}) - 1.5, 5);
    expect(n({ amarelos: 2, expulso: true })).toBeCloseTo(n({}) - 1.5, 5);
    expect(n({ penaltisPerdidos: 1 })).toBeCloseTo(n({}) - 0.7, 5);
  });

  it('desarme e bloqueio valem mais para o zagueiro que para o lateral (ADR-0189)', () => {
    const ganho = (pos: PosicaoT4) => notaOnze(pos, 65, { ...zero, desarmes: 4, bloqueios: 2 }, 'empate') - notaOnze(pos, 65, zero, 'empate');
    expect(ganho('ZAG')).toBeGreaterThan(ganho('LAT') + 0.5);
  });

  it.each([
    ['T4', false, ['4-4-2', '4-3-3', '4-2-3-1', '4-1-2-1-2', '3-5-2', '5-3-2']],
    ['T5, com as Jogadas', true, [...FORMACOES_T5]],
  ] as const)('a Formação não muda a Nota média da Posição na %s (ADR-0189, ADR-0212)', (_, t5, FORMS) => {
    // Na T5 o rival gira entre as 10: cada Jogada pesa diferente contra cada Formação (o espelho do 4-4-2 é só cruzamento).
    const porForma = FORMS.map((f) => (t5 ? Array.from({ length: 500 }, (_, i) => simularPartidaT4(entrada(i + 1, { fa: f, fb: FORMS[i % FORMS.length]!, t5 }))) : varias(500, { fa: f })).flatMap((r) => r.desempenhos).filter((d) => d.slot.lado === 'mandante' && d.substituicao !== 'ENTROU'));
    for (const pos of ['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as const) {
      const ms = porForma.map((ds) => ds.filter((d) => d.posicao === pos)).filter((l) => l.length).map((l) => l.reduce((x, d) => x + d.nota, 0) / l.length);
      expect(Math.max(...ms) - Math.min(...ms), `${pos}: ${ms.map((m) => m.toFixed(2))}`).toBeLessThan(0.4);
    }
  });

  it('Especializações: o Driblador corta mais e o Cruzador cruza mais', () => {
    const comEspec = (espec: 'PONTA_DRIBLADOR' | 'CRUZADOR') => {
      let cortes = 0, lado = 0;
      for (let seed = 1; seed <= 300; seed++) {
        const e = entrada(seed, { fa: '4-3-3' });
        e.mandante.jogadores = e.mandante.jogadores.map((j) => (j.posicao === 'PON' ? { ...j, especializacao: espec } : j));
        for (const l of simularPartidaT4(e).lances) {
          if (l.ataque !== 'mandante' || l.rota !== 'LADO' || !l.corrida?.venceu) continue;
          lado++;
          if (l.corte) cortes++;
        }
      }
      return cortes / lado;
    };
    expect(comEspec('PONTA_DRIBLADOR')).toBeGreaterThan(comEspec('CRUZADOR') + 0.15);
  });

  it('expulso sai de campo: não aparece em lances depois do cartão vermelho', () => {
    for (const r of rs) {
      const i = r.lances.findIndex((l) => l.falta?.cartao === 'VERMELHO');
      if (i < 0) continue;
      const autor = r.lances[i]!.falta!.autor;
      const depois = r.lances.slice(i + 1);
      const toca = depois.some((l) => [l.criador, l.finalizador, l.defensor, l.marcador].some((s) => s && s.lado === autor.lado && s.indice === autor.indice));
      expect(toca).toBe(false);
    }
  });
});

describe('Postura, Bônus tático e Ritmo com onze em campo (ADR-0191)', () => {
  type P = 'OFENSIVA' | 'EQUILIBRADA' | 'DEFENSIVA';
  const N = 1500;
  const rodar = (m: P, v: P, tecnicoDecidiu?: { mandante?: true; visitante?: true }) =>
    Array.from({ length: N }, (_, i) =>
      simularPartidaT4({ ...entrada(i + 1), postura: { mandante: m, visitante: v }, ...(tecnicoDecidiu ? { tecnicoDecidiu } : {}) }),
    );
  const ataques = (rs: ResultadoPartidaT4[], lado: 'mandante' | 'visitante') => media(rs, (r) => r.lances.filter((l) => l.ataque === lado).length);
  const vence = (rs: ResultadoPartidaT4[], lado: 'mandante' | 'visitante') => rs.filter((r) => r.vencedor === lado).length / rs.length;
  const CICLO: readonly (readonly [P, P])[] = [['OFENSIVA', 'EQUILIBRADA'], ['EQUILIBRADA', 'DEFENSIVA'], ['DEFENSIVA', 'OFENSIVA']];

  it.each(CICLO)('%s vence %s: o bônus vale para o mandante e para o visitante', (a, b) => {
    const sem = rodar(a, b);
    const com = rodar(a, b, { mandante: true });
    expect(vence(com, 'mandante') - vence(sem, 'mandante')).toBeGreaterThan(0.03);
    const semV = rodar(b, a);
    const comV = rodar(b, a, { visitante: true });
    expect(vence(comV, 'visitante') - vence(semV, 'visitante')).toBeGreaterThan(0.03);
    // Escolheu a Postura que perde (ou igual): nenhum bônus, a Partida sai igual.
    expect(rodar(b, a, { mandante: true }).slice(0, 30)).toEqual(semV.slice(0, 30));
  }, 120_000);

  it('a Ofensiva ataca mais e sofre mais contra-ataques; a Defensiva ataca menos; nenhuma vence sozinha', () => {
    const of = rodar('OFENSIVA', 'EQUILIBRADA');
    const de = rodar('DEFENSIVA', 'EQUILIBRADA');
    expect(ataques(of, 'mandante')).toBeGreaterThan(ataques(of, 'visitante') * 1.15);
    expect(ataques(de, 'mandante')).toBeLessThan(ataques(de, 'visitante') * 0.9);
    const contras = (rs: ResultadoPartidaT4[]) => media(rs, (r) => r.lances.filter((l) => l.contraAtaque && l.ataque === 'visitante').length);
    expect(contras(of)).toBeGreaterThan(contras(de));
    for (const rs of [of, de]) expect(Math.abs(vence(rs, 'mandante') - vence(rs, 'visitante'))).toBeLessThan(0.08);
  }, 120_000);

  it('não há mais Partida vazia: pelo menos 20 lances', () => {
    expect(Math.min(...rodar('EQUILIBRADA', 'EQUILIBRADA').map((r) => r.lances.length))).toBeGreaterThanOrEqual(20);
  }, 60_000);
});

describe('Ritmo pelo jeito dos Times (ADR-0193)', () => {
  type P = 'OFENSIVA' | 'EQUILIBRADA' | 'DEFENSIVA';
  const SEEDS = Array.from({ length: 4000 }, (_, i) => i + 1);
  const ritmos = (m: P, v: P, fm: FormacaoT4 = '4-4-2', fv: FormacaoT4 = '4-4-2', classico = false) =>
    SEEDS.map((s) => ritmoDoOnze(s, { mandante: m, visitante: v }, { mandante: fm, visitante: fv }, classico));
  const med = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

  it('sorteia de 14 a 28, sem acumular no mínimo', () => {
    const r = ritmos('EQUILIBRADA', 'EQUILIBRADA');
    expect(Math.min(...r)).toBe(PARAMETROS_ONZE.ritmoMinimo);
    expect(Math.max(...r)).toBeLessThanOrEqual(28);
    expect(med(r)).toBeGreaterThan(20.5);
    expect(med(r)).toBeLessThan(21.5);
    expect(r.filter((x) => x === PARAMETROS_ONZE.ritmoMinimo).length / r.length).toBeLessThan(0.02);
  });

  it('dois Ofensivos abrem o jogo e dois Defensivos travam; Formação e Clássico também contam, dos dois lados', () => {
    const base = med(ritmos('EQUILIBRADA', 'EQUILIBRADA'));
    expect(med(ritmos('OFENSIVA', 'OFENSIVA')) - base).toBeCloseTo(4, 1);
    expect(med(ritmos('OFENSIVA', 'EQUILIBRADA'))).toBe(med(ritmos('EQUILIBRADA', 'OFENSIVA')));
    expect(med(ritmos('DEFENSIVA', 'DEFENSIVA'))).toBeLessThan(base - 2.5);
    expect(med(ritmos('EQUILIBRADA', 'EQUILIBRADA', '4-3-3', '4-3-3')) - base).toBeCloseTo(2, 1);
    expect(med(ritmos('EQUILIBRADA', 'EQUILIBRADA', '5-3-2', '5-3-2'))).toBeLessThan(base - 1.5);
    expect(med(ritmos('EQUILIBRADA', 'EQUILIBRADA', '4-4-2', '4-4-2', true)) - base).toBeCloseTo(2, 1);
  });

  it('nunca sai da faixa, e dois Ofensivos não viram chuva de gols', () => {
    expect(Math.min(...ritmos('DEFENSIVA', 'DEFENSIVA', '5-3-2', '5-3-2'))).toBe(PARAMETROS_ONZE.ritmoMinimo);
    expect(Math.max(...ritmos('OFENSIVA', 'OFENSIVA', '4-3-3', '4-3-3', true))).toBeLessThanOrEqual(PARAMETROS_ONZE.ritmoMaximo);
    const gols = (p: P) => media(Array.from({ length: 800 }, (_, i) => simularPartidaT4({ ...entrada(i + 1), postura: { mandante: p, visitante: p } })), (r) => r.gols.mandante + r.gols.visitante);
    const [aberto, travado] = [gols('OFENSIVA'), gols('DEFENSIVA')];
    expect(aberto).toBeGreaterThan(travado + 1.5);
    expect(aberto).toBeLessThan(6.2);
  }, 60_000);
});

describe('Menos sorte com onze em campo (ADR-0200)', () => {
  it('o Time 10 de OVR acima vence mais de 8 em cada 10 sem mudar o jogo entre iguais', () => {
    const vitorias = (a: number, b: number) => { const { seed: _, ...e } = entrada(1, { a, b }); return chanceDeVitoriaT4(e, 2000).mandante; };
    expect(vitorias(65, 55)).toBeGreaterThanOrEqual(80);
    expect(vitorias(55, 55)).toBeLessThanOrEqual(40);
  });
});

describe('Goleiro não sobe mais rápido que o zagueiro (ADR-0205)', () => {
  it('com Times de 75, o ganho de OVR por jogo do goleiro fica perto do zagueiro', () => {
    const g: Record<string, number[]> = {};
    for (let s = 1; s <= 600; s++) {
      for (const d of simularPartidaT4(entrada(s, { a: 75, b: 75, fb: '4-2-3-1' })).desempenhos) (g[d.posicao] ??= []).push(d.deltaOvr);
    }
    const m = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
    expect(m(g.GOL!)).toBeLessThan(m(g.ZAG!) + 0.1);
    expect(m(g.GOL!)).toBeGreaterThan(0.2);
  });
});

describe('T5 sem o Ganho maior da T2 (ADR-0207)', () => {
  it('ganha cerca de 3/4 do ganho de antes (o limite por Partida já cortava parte), na versão da T5; a Partida em si não muda', () => {
    let com = 0, sem = 0;
    for (let s = 1; s <= 300; s++) {
      const a = simularPartidaT4(entrada(s, { a: 65, b: 65 }));
      const b = simularPartidaT4({ ...entrada(s, { a: 65, b: 65 }), semGanhoMaior: true });
      expect(b.gols).toEqual(a.gols);
      expect(b.versaoSim).toBe(VERSAO_SIM_T5);
      for (const d of a.desempenhos) com += Object.values(d.deltaHabilidades).reduce((x, y) => x + y, 0);
      for (const d of b.desempenhos) sem += Object.values(d.deltaHabilidades).reduce((x, y) => x + y, 0);
    }
    expect(sem / com).toBeGreaterThan(0.65);
    expect(sem / com).toBeLessThan(0.85);
  });
});
