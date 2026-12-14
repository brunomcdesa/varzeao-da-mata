import { describe, expect, it } from 'vitest';
import { FORMACOES_T4, LINHAS_DA_FORMACAO_T4, VAGAS_DA_FORMACAO_T4, desenhoDaFormacaoT4, formacaoDasPosicoesT4, lugaresPorPosicaoT4, posicoesDaFormacaoT4, type FormacaoT4, type PosicaoT4 } from '@liga/shared';
import { vagasDoOnze } from '../src/formacao.js';

/** Os números do nome da Formação: 4-4-2 → [4, 4, 2]. */
const numeros = (f: FormacaoT4) => f.split('-').map(Number);

describe('Formações da T4 no campo (ADR-0163)', () => {
  it.each(FORMACOES_T4)('%s: as linhas têm os números do nome e as vagas da Formação', (f) => {
    expect(LINHAS_DA_FORMACAO_T4[f].map((l) => l.length)).toEqual(numeros(f));
    const contagem = (ps: readonly PosicaoT4[], p: PosicaoT4) => ps.filter((x) => x === p).length;
    const todas = LINHAS_DA_FORMACAO_T4[f].flat();
    for (const p of ['ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as const) expect(contagem(todas, p)).toBe(VAGAS_DA_FORMACAO_T4[f][p]);
    expect(desenhoDaFormacaoT4(f)).toHaveLength(10);
  });

  it('4-4-2: meias e pontas na mesma linha do meio, só os 2 atacantes na frente', () => {
    const d = desenhoDaFormacaoT4('4-4-2');
    const y = (p: PosicaoT4) => d.filter((v) => v.posicao === p).map((v) => v.y);
    expect(y('PON')).toEqual(y('MEI').concat(y('MEI')).slice(0, 2));
    expect(y('ATA')[0]!).toBeLessThan(y('PON')[0]!);
    expect(y('LAT')[0]!).toBe(y('ZAG')[0]!);
  });

  it('3-5-2: só os 3 zagueiros atrás; os laterais são alas na linha dos 5 do meio', () => {
    const d = desenhoDaFormacaoT4('3-5-2');
    const atras = Math.max(...d.map((v) => v.y));
    const defesa = d.filter((v) => v.y > atras - 0.3);
    expect(defesa.map((v) => v.posicao)).toEqual(['ZAG', 'ZAG', 'ZAG']);
    const alas = d.filter((v) => v.posicao === 'LAT');
    const meias = d.filter((v) => v.posicao === 'MEI');
    expect(alas.map((v) => v.x)).toEqual([0.12, 0.88]);
    const zagueiros = d.filter((v) => v.posicao === 'ZAG');
    for (const a of alas) {
      expect(a.y).toBeLessThan(Math.min(...zagueiros.map((z) => z.y)));
      expect(Math.abs(a.y - meias[0]!.y)).toBeLessThan(0.2);
    }
  });

  it('4-2-3-1 e 4-1-2-1-2: os pontas ficam na linha do meia, o 3º meia do losango fica à frente', () => {
    const a = desenhoDaFormacaoT4('4-2-3-1');
    expect(a.find((v) => v.posicao === 'PON')!.y).toBe(a.find((v) => v.posicao === 'MEI')!.y);
    expect(a.find((v) => v.posicao === 'ATA')!.y).toBeLessThan(a.find((v) => v.posicao === 'MEI')!.y);
    const b = desenhoDaFormacaoT4('4-1-2-1-2');
    const meias = b.filter((v) => v.posicao === 'MEI').map((v) => v.y).sort((x, y) => y - x);
    expect(new Set(meias).size).toBe(2);
    expect(b.find((v) => v.posicao === 'VOL')!.y).toBeGreaterThan(meias[0]!);
  });

  it('o primeiro de cada Posição é o da esquerda de quem ataca', () => {
    for (const f of FORMACOES_T4) for (const lista of Object.values(lugaresPorPosicaoT4(f))) expect(lista.map((v) => v.x)).toEqual([...lista.map((v) => v.x)].sort((a, b) => a - b));
  });

  it('acha a Formação pelas Posições do onze', () => {
    for (const f of FORMACOES_T4) expect(formacaoDasPosicoesT4(posicoesDaFormacaoT4(f))).toBe(f);
    expect(formacaoDasPosicoesT4(['GOL', 'ZAG'])).toBeNull();
  });

  it('o mini-campo do Capitão tem as 11 vagas dentro do campo', () => {
    for (const f of FORMACOES_T4) {
      const v = vagasDoOnze(f);
      expect(v).toHaveLength(11);
      expect(v.every((q) => q.x >= 3 && q.x <= 45 && q.y >= 3 && q.y <= 72)).toBe(true);
    }
  });
});
