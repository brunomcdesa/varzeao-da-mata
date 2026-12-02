import { describe, expect, it } from 'vitest';
import { habilidadesDoPerfil, type Escalacao, type PerfilDoJuiz, type Posicao, type TimeId } from '@liga/shared';
import { simularPartida, type ResultadoPartida, type SlotRef } from '@liga/sim';
import { DURACAO_JOGADA, DURACAO_JOGO, PESO_DO_REBOTE, Timeline, ehT3 } from '../src/timeline.js';
import { F_TOQUE_REBOTE } from '../src/jogada.js';
import { Roteiro, CAMERA_LENTA_DO_GOL_DE_PLACA } from '../src/roteiro.js';
import { montarNarracao } from '../src/narracao.js';

const ORDEM: Posicao[] = ['GOL', 'ZAG', 'ZAG', 'MEI', 'MEI', 'ATA', 'ATA'];
const esc = (time: TimeId): Escalacao => ({
  time,
  jogadores: ORDEM.map((posicao, i) => ({ jogadorId: `${time}-${i}`, posicao, ovr: 70, habilidades: habilidadesDoPerfil(posicao, 70) })),
});
const entrada = (seed: number) => ({ mandante: esc('CAP'), visitante: esc('ONC'), seed, fase: 'LIGA' as const, t2: { postura: { mandante: 'OFENSIVA' as const, visitante: 'EQUILIBRADA' as const } } });
const t3 = (seed: number, juiz: PerfilDoJuiz = 'NORMAL') => simularPartida({ ...entrada(seed), t3: { juiz } });
const achar = (f: (r: ResultadoPartida) => boolean, juiz: PerfilDoJuiz = 'NORMAL') => {
  for (let s = 1; s < 3000; s++) {
    const r = t3(s, juiz);
    if (f(r)) return r;
  }
  throw new Error('nenhuma Partida');
};

describe('Partida com as regras da Temporada 3 (ADR-0094)', () => {
  it('é reconhecida pelo Juiz guardado', () => {
    expect(ehT3(simularPartida(entrada(7)))).toBe(false);
    expect(ehT3(t3(7))).toBe(true);
  });

  it('o estilo "chute de longe" só aparece no Chute de longe de verdade; na T2, continua sorteado', () => {
    for (let s = 1; s <= 30; s++) {
      const r = t3(s);
      const tl = new Timeline(r, { mandante: esc('CAP'), visitante: esc('ONC') });
      r.lances.forEach((l, i) => {
        if (tl.planos[i]!.estilo === 'CHUTE_DE_LONGE') expect(l.chuteDeLonge).toBe(true);
        if (l.chuteDeLonge) expect(tl.planos[i]!.estilo).toBe('CHUTE_DE_LONGE');
      });
    }
    const antigos = Array.from({ length: 30 }, (_, s) => simularPartida(entrada(s + 1)));
    const estilos = antigos.flatMap((r) => new Timeline(r, { mandante: esc('CAP'), visitante: esc('ONC') }).planos.map((p) => p.estilo));
    expect(estilos).toContain('CHUTE_DE_LONGE');
  });

  it('o Rebote continua de onde a defesa deixou a bola, rolando (ela nunca fica parada esperando)', () => {
    const r = achar((x) => x.lances.some((l) => l.rebote && l.tipo === 'GOL'));
    const tl = new Timeline(r, { mandante: esc('CAP'), visitante: esc('ONC') });
    const i = r.lances.findIndex((l) => l.rebote && l.tipo === 'GOL');
    const defesa = tl.planos[i - 1]!;
    const rebote = tl.planos[i]!;
    expect(rebote.estilo).toBe('REBOTE');
    const fimDaDefesa = defesa.bola[defesa.bola.length - 1]!;
    const inicioDoRebote = rebote.bola[0]!;
    expect(fimDaDefesa.tipo).toBe('VOO');
    expect(inicioDoRebote.tipo).toBe('VOO');
    if (fimDaDefesa.tipo === 'VOO' && inicioDoRebote.tipo === 'VOO') expect(inicioDoRebote.origem).toEqual(fimDaDefesa.destino);
  });

  it('no Rebote quem fica com a bola já vem correndo desde a defesa e chega nela logo, sem a bola parar', () => {
    let rebotes = 0;
    for (let s = 1; s <= 60; s++) {
      const r = t3(s);
      const tl = new Timeline(r, { mandante: esc('CAP'), visitante: esc('ONC') });
      r.lances.forEach((l, i) => {
        if (!l.rebote || r.lances[i - 1]?.tipo !== 'DEFESA') return;
        rebotes++;
        const jd = tl.janelas[i - 1]!;
        const jr = tl.janelas[i]!;
        // A sobra é curta: bem menos que uma jogada inteira.
        expect(jr.fim - jr.inicio).toBeLessThanOrEqual(DURACAO_JOGADA * PESO_DO_REBOTE + 1e-6);
        const dono = l.tipo === 'DESARME' ? l.defensor : l.finalizador!;
        const noQuadro = (t: number, s: SlotRef) => tl.estado(t).jogadores.find((j) => j.slot.lado === s.lado && j.slot.indice === s.indice)!.pos;
        // Quando o Rebote começa, o atacante já está perto da bola (não sai do meio-campo).
        const e0 = tl.estado(jr.inicio);
        const a0 = noQuadro(jr.inicio, l.finalizador!);
        expect(Math.hypot(a0.x - e0.bola.x, a0.y - e0.bola.y)).toBeLessThan(0.12);
        // Do goleiro soltar até o primeiro toque, a bola nunca fica parada.
        const toque = jr.inicio + (jr.fim - jr.inicio) * F_TOQUE_REBOTE;
        let antes = tl.estado(jd.resolucao + 2).bola;
        for (let t = jd.resolucao + 2.5; t < toque; t += 0.5) {
          const agora = tl.estado(t).bola;
          expect(Math.hypot(agora.x - antes.x, agora.y - antes.y)).toBeGreaterThan(1e-5);
          antes = agora;
        }
        // No toque, quem fica com a bola está nela (a bola não pula até ele).
        const d = noQuadro(toque, dono);
        const b = tl.estado(toque).bola;
        expect(Math.hypot(d.x - b.x, d.y - b.y)).toBeLessThan(0.03);
      });
    }
    expect(rebotes).toBeGreaterThan(10);
  });

  it('o relógio chega aos 90 no começo dos Acréscimos e mostra 90+n com a placa levantada', () => {
    const r = t3(11);
    const tl = new Timeline(r, { mandante: esc('CAP'), visitante: esc('ONC') });
    const ini = tl.inicioDosAcrescimos!;
    expect(ini).toBeGreaterThan(80 * 60);
    expect(tl.estado(ini - 30).acrescimo).toBeUndefined();
    const dentro = tl.estado(ini + 5);
    expect(dentro.minuto).toBe(90);
    expect(dentro.acrescimo).toBe(1);
    expect(dentro.placaDosAcrescimos?.minutos).toBe(r.acrescimos);
    expect(tl.estado(DURACAO_JOGO - 1).acrescimo).toBe(r.acrescimos);
  });

  it('a placa do Juiz aparece no começo, com o Perfil dele', () => {
    const tl = new Timeline(t3(3, 'RIGOROSO'), { mandante: esc('CAP'), visitante: esc('ONC') });
    expect(tl.estado(5).placaDoJuiz?.perfil).toBe('RIGOROSO');
    expect(tl.estado(200).placaDoJuiz).toBeUndefined();
  });

  it('Narrador: Juiz na abertura, Trave, Rebote, Gol de placa e Acréscimos', () => {
    const r = achar((x) => x.lances.some((l) => l.golDePlaca) && x.lances.some((l) => l.rebote && l.tipo === 'GOL'), 'DEIXA_JOGAR');
    const tl = new Timeline(r, { mandante: esc('CAP'), visitante: esc('ONC') });
    const falas = montarNarracao(new Roteiro(tl));
    const texto = falas.map((f) => f.texto).join(' | ');
    expect(falas[0]!.texto).toContain('deixa o jogo correr');
    expect(texto).toMatch(/Gol de placa|Que pintura/);
    expect(texto).toMatch(/rebote|sobra/i);
    // O Gol de placa nunca vem com a fala de Goleada se o placar não for de Goleada.
    const i = falas.findIndex((f) => /Gol de placa|Que pintura/.test(f.texto));
    expect(falas[i + 1]!.texto).not.toMatch(/[Gg]oleada/);
    const comTrave = achar((x) => x.lances.some((l) => l.trave));
    const tlT = new Timeline(comTrave, { mandante: esc('CAP'), visitante: esc('ONC') });
    const aoVivo = montarNarracao(new Roteiro(tlT, { duracaoLance: { DESARME: 3 }, duracaoMaxima: 10_000, bolasParadas: true }), undefined, { aoVivo: true });
    expect(aoVivo.map((f) => f.texto).join(' ')).toMatch(/trave|poste|ferro/i);
  });

  it('no Reels o Gol de placa passa em câmera lenta e o Rebote vem junto com a defesa', () => {
    const r = achar((x) => x.lances.some((l) => l.golDePlaca) && x.lances.some((l) => l.rebote && l.tipo === 'GOL'));
    const ro = new Roteiro(new Timeline(r, { mandante: esc('CAP'), visitante: esc('ONC') }));
    const placa = ro.segmentos.find((s) => s.tipo === 'LANCE' && r.lances[s.lance!]!.golDePlaca)!;
    expect(placa.resolucao! - placa.inicio).toBeGreaterThan(8 * 0.55 * (CAMERA_LENTA_DO_GOL_DE_PLACA - 0.1));
    const rebote = ro.segmentos.find((s) => s.tipo === 'LANCE' && r.lances[s.lance!]!.rebote)!;
    expect(ro.segmentos.some((s) => s.lance === rebote.lance! - 1)).toBe(false);
  });
});

describe('Copa no Narrador (ADR-0088)', () => {
  it('abre como Copa e fecha dizendo quem avança ou é campeão da Copa', async () => {
    const { aberturaDoMataMata, desfechoDoMataMata } = await import('../src/narracao.js');
    const oitavas = { etapa: 'SEMIFINAL' as const, temporada: 3, serie: null, copa: 'OITAVAS' as const };
    expect(aberturaDoMataMata(oitavas, 'ONC', 'LEA', 1)).toContain('Oitavas de Clássico');
    expect(aberturaDoMataMata(oitavas, 'ONC', 'LEA', 1)).toContain('Clássico dos Felinos');
    expect(desfechoDoMataMata(oitavas, 'ONC')).toBe('A Onça avança na Copa!');
    const final = { etapa: 'FINAL' as const, temporada: 3, serie: null, copa: 'FINAL' as const };
    expect(aberturaDoMataMata(final, 'CAP', 'TAT', 1)).toContain('Final da Copa');
    expect(desfechoDoMataMata(final, 'CAP')).toBe('A Capivara é campeão da Copa do Varzeão da Mata!');
  });
});
