import { describe, expect, it } from 'vitest';
import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, duracaoAoVivoMs, type Escalacao, type FormacaoT4, type PosicaoT4, type TimeId } from '@liga/shared';
import { simularPartidaT4, type EscalacaoT4, type ResultadoPartida } from '@liga/sim';
import { agendarAoVivo, duracaoAoVivo, estimarDuracao, eventosAoVivo, roteiroAoVivo } from '../src/aoVivo.js';
import { montarNarracao } from '../src/narracao.js';
import { cartelaDaPausaEm, resumoDaPausa } from '../src/pausa.js';
import { Roteiro } from '../src/roteiro.js';
import { Timeline, VELOCIDADE_AO_VIVO, temposDoJogo } from '../src/timeline.js';

const esc = (time: TimeId): EscalacaoT4 => ({
  time,
  jogadores: posicoesDaFormacaoT4('4-3-3').map((p, i) => ({ jogadorId: `${time}${i}`, posicao: p, ovr: 70, habilidades: habilidadesDoPerfilT4(p, 70) })),
  banco: (['ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as PosicaoT4[]).map((p, i) => ({ jogadorId: `${time}b${i}`, posicao: p, ovr: 67, habilidades: habilidadesDoPerfilT4(p, 67) })),
});
const e = { mandante: esc('ONC'), visitante: esc('CAP') };
const escalacoes = e as unknown as Record<'mandante' | 'visitante', Escalacao>;
const jogo = (seed: number, fase: 'LIGA' | 'MATA_MATA' = 'MATA_MATA', intervalo = true) =>
  simularPartidaT4({ ...e, seed, fase, formacao: { mandante: '4-3-3' as FormacaoT4, visitante: '4-3-3' as FormacaoT4 }, postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', escalaDoGanho: 0.5, ...(intervalo ? { intervalo: true } : {}) }) as unknown as ResultadoPartida;
const todos = Array.from({ length: 24 }, (_, i) => jogo(i + 1));
const naProrrogacao = todos.find((r) => r.prorrogacao && !r.penaltis)!;
const nosPenaltis = todos.find((r) => r.penaltis)!;
const nosNoventa = todos.find((r) => !r.prorrogacao)!;
const tres = [nosNoventa, naProrrogacao, nosPenaltis];
const tl = (r: ResultadoPartida) => new Timeline(r, escalacoes);

describe('Intervalo e Prorrogação na tela (T6, ADR-0208)', () => {
  it('30 s de Intervalo; a Prorrogação tem 2 tempos de 75 s de Ao Vivo', () => {
    const s = (x: number) => x / VELOCIDADE_AO_VIVO;
    const n = temposDoJogo(nosNoventa);
    expect(n.pausas.map((p) => [p.tipo, s(p.inicio), s(p.fim)])).toEqual([['INTERVALO', 225, 255]]);
    expect(s(n.tempos.at(-1)!.fim)).toBe(480);
    const p = temposDoJogo(naProrrogacao);
    expect(p.pausas.map((x) => x.tipo)).toEqual(['INTERVALO', 'PRORROGACAO', 'VIRADA']);
    expect(p.tempos.slice(2).map((x) => [x.minutoDe, x.minutoAte, s(x.fim - x.inicio)])).toEqual([[90, 105, 75], [105, 120, 75]]);
    expect(temposDoJogo(jogo(1, 'LIGA', false)).pausas).toEqual([]);
  });

  it('o Ao Vivo cabe na duração fixa, mesmo com Prorrogação e pênaltis', () => {
    for (const r of todos) expect(tl(r).duracao / VELOCIDADE_AO_VIVO).toBeLessThanOrEqual(duracaoAoVivoMs('MATA_MATA', 6) / 1000);
    expect(tl(jogo(1, 'LIGA')).duracao / VELOCIDADE_AO_VIVO).toBeLessThanOrEqual(duracaoAoVivoMs('LIGA', 6) / 1000);
  });

  it('nenhum lance entra numa parada, e o relógio nunca volta', () => {
    for (const r of tres) {
      const t = tl(r);
      for (const j of t.janelas) for (const p of t.pausas) expect(j.fim <= p.inicio + 1e-6 || j.inicio >= p.fim - 1e-6).toBe(true);
      let antes = 0;
      for (let x = 0; x < t.duracaoDoJogo; x += 50) {
        const m = t.estado(x).minuto;
        expect(m).toBeGreaterThanOrEqual(antes);
        antes = m;
      }
      expect(t.placarEm(t.duracao)).toEqual(r.gols);
    }
  });

  it('os Times trocam de lado em cada parada e não saltam na tela', () => {
    const t = tl(naProrrogacao);
    const goleiro = (x: number) => t.estado(x).jogadores.find((j) => j.slot.lado === 'mandante' && j.slot.indice === 0 && !j.saindo)!.pos.y;
    const [a, b, c, d] = t.tempos.map((x) => goleiro(x.inicio + 1));
    expect(a! > 0.5).toBe(true);
    expect(b! < 0.5).toBe(true);
    expect(c! > 0.5).toBe(true);
    expect(d! < 0.5).toBe(true);
    for (const p of t.pausas) {
      let antes = t.estado(p.inicio - 4).jogadores;
      for (let x = p.inicio - 2; x < p.fim + 4; x += 2) {
        const agora = t.estado(x).jogadores;
        for (const j of agora) {
          const q = antes.find((y) => y.slot.lado === j.slot.lado && y.slot.indice === j.slot.indice && y.saindo === j.saindo && y.ocupante === j.ocupante);
          // Quem entra na troca aparece na beira do campo: não é salto.
          if (q) expect(Math.hypot(j.pos.x - q.pos.x, j.pos.y - q.pos.y), `${p.tipo} ${x - p.inicio}`).toBeLessThan(0.12);
        }
        antes = agora;
      }
    }
  });

  it('a cartela só conta o que já aconteceu', () => {
    for (const r of todos) {
      const t = tl(r);
      const c = resumoDaPausa(t, t.pausas[0]!);
      const ate45 = r.lances.filter((l) => l.tipo === 'GOL' && l.minuto <= 45);
      expect(c.placar.mandante + c.placar.visitante).toBe(ate45.length);
      expect(c.gols.mandante.length + c.gols.visitante.length).toBeLessThanOrEqual(ate45.length);
      for (const l of ['mandante', 'visitante'] as const) expect(!!c.postura[l]).toBe(r.posturaNoSegundoTempo![l] !== 'EQUILIBRADA');
    }
    const t = tl(naProrrogacao);
    const meio = (k: number) => (t.pausas[k]!.inicio + t.pausas[k]!.fim) / 2;
    expect(cartelaDaPausaEm(t, meio(0))?.pausa.tipo).toBe('INTERVALO');
    expect(cartelaDaPausaEm(t, meio(1))?.pausa.tipo).toBe('PRORROGACAO');
    expect(cartelaDaPausaEm(t, meio(2))).toBeNull();
    expect(cartelaDaPausaEm(t, 1000)).toBeNull();
  });

  it('o Reels ganha as cartelas na ordem do jogo, dentro do teto (a cartela de troca fica fora da conta)', () => {
    for (const r of todos.slice(0, 12)) {
      const segs = new Roteiro(tl(r)).segmentos;
      const tipos = segs.map((s) => (s.tipo === 'PAUSA' ? s.pausa!.tipo : s.tipo));
      expect(tipos.filter((x) => x === 'INTERVALO')).toHaveLength(1);
      expect(tipos.filter((x) => x === 'PRORROGACAO')).toHaveLength(r.prorrogacao ? 1 : 0);
      if (r.penaltis) expect(tipos.indexOf('PRORROGACAO')).toBeLessThan(tipos.indexOf('PENALTIS'));
      const jogados = segs.filter((s) => s.tipo === 'LANCE' || s.tipo === 'PAUSA');
      for (let i = 1; i < jogados.length; i++) expect(jogados[i]!.jogoInicio!).toBeGreaterThanOrEqual(jogados[i - 1]!.jogoInicio!);
      for (let i = 1; i < segs.length; i++) expect(segs[i]!.inicio).toBeCloseTo(segs[i - 1]!.fim, 6);
// Gol e a falta dele nunca saem do vídeo; o teto vale enquanto sobra outro lance para cortar.
      const sobra = segs.some((x) => x.tipo === 'LANCE' && !['GOL', 'FALTA'].includes(r.lances[x.lance!]!.tipo));
      if (sobra) expect(segs.at(-1)!.fim).toBeLessThanOrEqual(75 + 7 + (r.penaltis ? 40 : 0));
    }
  });

  it('o Locutor anuncia o Intervalo, a Prorrogação e quem venceu nela', () => {
    const falas = (r: ResultadoPartida) => { const t = tl(r); return montarNarracao(new Roteiro(t)); };
    expect(falas(nosNoventa).some((f) => f.id === 'pausa-intervalo')).toBe(true);
    expect(falas(nosNoventa).some((f) => /prorroga/i.test(f.texto))).toBe(false);
    expect(falas(naProrrogacao).some((f) => f.id === 'pausa-prorrogacao')).toBe(true);
    expect(falas(naProrrogacao).some((f) => /venceu na prorrogação/.test(f.texto))).toBe(true);
    expect(falas(nosPenaltis).some((f) => /prorrogação/.test(f.texto) && /pênaltis/.test(f.texto))).toBe(true);
  });

  it('no Ao Vivo, a fala da parada entra na hora e ninguém diz "bola rolando" com o jogo parado', () => {
    for (const r of tres) {
      const t = tl(r);
      const falas = roteiroAoVivo(t);
      const agenda = agendarAoVivo(falas, (id) => estimarDuracao(falas.find((f) => f.id === id)!.texto));
      expect(agenda.some((a) => a.id === 'pausa-intervalo' && a.inicio >= 225 && a.inicio < 227)).toBe(true);
      expect(falas.some((f) => f.id === 'meio')).toBe(false);
      for (const a of agenda) {
        if (a.inicio < 226 || a.inicio > 250) continue;
        expect(falas.find((f) => f.id === a.id)!.texto).not.toMatch(/Bola rolando|Segue o jogo/);
      }
      expect(falas.some((f) => /noventa minutos e acabou/.test(f.texto))).toBe(false);
      const apitos = eventosAoVivo(t).filter((x) => x.tipo.startsWith('APITO')).length;
      expect(apitos).toBeGreaterThanOrEqual(2 + 2 * t.pausas.length - 1);
      expect(duracaoAoVivo(t)).toBeLessThanOrEqual(780);
    }
  });
});
