import { describe, expect, it } from 'vitest';
import { brigaNosCorridos, type BrigaPeloMataMata, type LinhaDaBriga, type PartidaParaBriga, type TimeId } from '@liga/shared';
import { faixaDaBriga, plaquinhasDaBriga } from '../src/desenho.js';
import { aberturaDaBriga, desfechoDaBriga, falaDosGarantidos, falasDaNecessidade, seAcabarAssim } from '../src/narracao.js';
import { desfechoNaTelaNosCorridos, festaNosCorridos, seloNosCorridos } from '../src/brigaCorridos.js';

const l = (time: TimeId, pontos: number, vitorias = Math.floor(pontos / 3), saldo = 0, golsPro = 10): LinhaDaBriga => ({ time, pontos, vitorias, saldo, golsPro });
const j = (mandante: TimeId, visitante: TimeId, hora: number) => ({ mandante, visitante, hora });
const A = [l('ONC', 38), l('CAP', 37), l('PRE', 30), l('ARA', 27), l('SAG', 25), l('QUA', 22), l('TAM', 20), l('TUC', 19), l('TAT', 16), l('GAM', 8)];
const B = [l('BES', 38), l('LEA', 33), l('BOT', 29), l('SUC', 28), l('COR', 24), l('LOB', 23), l('JAC', 21), l('TAR', 20), l('JAB', 14), l('TEI', 12)];
const ts = (mandante: TimeId, visitante: TimeId) => ({ mandante, visitante });
const p = (mandante: number, visitante: number) => ({ mandante, visitante });
const textos = (x: ReturnType<typeof plaquinhasDaBriga>) => [x.mandante.texto, x.visitante.texto];
const tudo = (b: BrigaPeloMataMata, t: ReturnType<typeof ts>, g: ReturnType<typeof p>) =>
  [faixaDaBriga(b, t), ...textos(plaquinhasDaBriga(b, t, p(0, 0), false, true)), ...textos(plaquinhasDaBriga(b, t, g, true)), aberturaDaBriga(b, t), falaDosGarantidos(b, t), ...falasDaNecessidade(b, t), seAcabarAssim(b, t, g), ...desfechoDaBriga(b, t, g)].join('\n');

describe('Briga nos pontos corridos (ADR-0187)', () => {
  it('jogo do título na última Rodada: empate dá o título ao líder, e quem vence é campeão', () => {
    const b: BrigaPeloMataMata = { serie: 'A', caem: 3, tabela: A, depois: [], corridos: { sobem: 0, jogados: [] } };
    const t = ts('ONC', 'CAP');
    expect(faixaDaBriga(b, t)).toBe('Última Rodada da Série A · Vale o título');
    expect(seloNosCorridos(b, t)).toBe('Vale o título');
    expect(textos(plaquinhasDaBriga(b, t, p(0, 0), false, true))).toEqual(['Empate dá o título', 'Vencendo, é campeão']);
    expect(textos(plaquinhasDaBriga(b, t, p(0, 1), false))).toEqual(['Assim: sem título', 'Assim: campeão']);
    expect(seAcabarAssim(b, t, p(0, 1), p(0, 0))).toBe('Se terminar assim, a Capivara é campeão, e a Onça fica sem o título!');
    expect(festaNosCorridos(b, t, p(0, 1))).toEqual({ time: 'CAP', titulo: 'Campeão!' });
    expect(desfechoDaBriga(b, t, p(0, 1))[0]).toBe('A Capivara é campeão da Série A do Varzeão da Mata!');
  });

  it('empate total no último jogo: vale o confronto direto, não a sigla', () => {
    const tabela = [l('ONC', 35, 11, 8, 20), l('CAP', 38, 12, 9, 21), ...A.slice(2)];
    const b = (gm: number, gv: number): BrigaPeloMataMata => ({ serie: 'A', caem: 3, tabela, depois: [], corridos: { sobem: 0, jogados: [{ mandante: 'CAP', visitante: 'ONC', gm, gv }] } });
    // A Onça vence o Gambá por 1 a 0 e iguala tudo com a Capivara.
    expect(festaNosCorridos(b(2, 0), ts('ONC', 'GAM'), p(1, 0))).toEqual({ time: 'CAP', titulo: 'Campeão!' });
    expect(festaNosCorridos(b(0, 2), ts('ONC', 'GAM'), p(1, 0))).toEqual({ time: 'ONC', titulo: 'Campeão!' });
    expect(desfechoDaBriga(b(2, 0), ts('ONC', 'GAM'), p(1, 0)).at(-1)).toBe('E com esse resultado, a Capivara é campeão da Série A!');
  });

  it('título com antecedência: campeão na hora, taça na última Rodada', () => {
    const tabela = A.map((x) => (x.time === 'CAP' ? l('CAP', 34) : x));
    const b: BrigaPeloMataMata = { serie: 'A', caem: 3, rodada: 17, ultimaRodada: 18, tabela, depois: [j('CAP', 'TUC', 17), j('GAM', 'CAP', 18), j('ONC', 'PRE', 18), j('TAM', 'TAT', 16)], corridos: { sobem: 0 } };
    const t = ts('ONC', 'ARA');
    expect(seloNosCorridos(b, t)).toBe('Pode dar título');
    expect(aberturaDaBriga(b, t)).toBe('Rodada 17 de 18 da Série A, e hoje pode sair o campeão!');
    expect(festaNosCorridos(b, t, p(2, 0))).toEqual({ time: 'ONC', titulo: 'Já é campeão!' });
    expect(festaNosCorridos(b, t, p(0, 2))).toBeNull();
    // Na última Rodada, quem já é campeão recebe a taça mesmo perdendo.
    const ultima: BrigaPeloMataMata = { serie: 'A', caem: 3, tabela: [l('ONC', 45), ...tabela.slice(1)], depois: [j('CAP', 'TUC', 17)], corridos: { sobem: 0 } };
    expect(aberturaDaBriga(ultima, ts('ONC', 'PRE'))).toContain('dia de entregar a taça pra Onça');
    expect(seloNosCorridos(ultima, ts('ONC', 'PRE'))).toBe('Dia da taça');
    expect(festaNosCorridos(ultima, ts('ONC', 'PRE'), p(0, 3))).toEqual({ time: 'ONC', titulo: 'A taça é da Onça!' });
  });

  it('acesso na B e queda na A, nunca falando de Mata-mata nem de Semifinal', () => {
    const acesso: BrigaPeloMataMata = { serie: 'B', tabela: B, depois: [j('BES', 'LEA', 13)], corridos: { sobem: 3 } };
    expect(seloNosCorridos(acesso, ts('BOT', 'SUC'))).toBe('Vale o acesso');
    expect(textos(plaquinhasDaBriga(acesso, ts('BOT', 'SUC'), p(0, 0), false, true))).toEqual(['Empatando, sobe', 'Vencendo, sobe']);
    expect(desfechoNaTelaNosCorridos(acesso, ts('BOT', 'SUC'), p(1, 2))).toEqual(['Boto não sobe', 'Sucuri na Série A!']);
    const queda: BrigaPeloMataMata = { serie: 'A', caem: 3, tabela: A, depois: [j('QUA', 'TAT', 17), j('ONC', 'CAP', 18)], corridos: { sobem: 0 } };
    expect(seloNosCorridos(queda, ts('TAM', 'TUC'))).toBe('Vale a permanência');
    expect(desfechoNaTelaNosCorridos(queda, ts('TAM', 'TUC'), p(1, 2))).toEqual(['Tamanduá rebaixado', 'Tucano salvo']);
    for (const [b, t] of [[acesso, ts('BOT', 'SUC')], [queda, ts('TAM', 'TUC')], [queda, ts('SAG', 'GAM')], [acesso, ts('BES', 'TEI')]] as const) {
      expect(tudo(b, t, p(1, 2))).not.toMatch(/mata-mata|semifinal|classific|undefined/i);
    }
  });

  it('a Briga existe nas 3 últimas Rodadas e, antes, só no jogo que pode dar o título', () => {
    const times = A.map((x) => x.time);
    const jogos: PartidaParaBriga[] = [];
    let id = 0;
    const r = [...times];
    for (let n = 1; n <= 18; n++) {
      for (let i = 0; i < 5; i++) {
        const [m, v] = [r[i]!, r[9 - i]!];
        const ganha = times.indexOf(m) < times.indexOf(v);
        jogos.push({ id: ++id, fase: 'LIGA', rodada: n, mandante: m, visitante: v, apito: Date.parse('2027-01-08T17:00:00Z') + n * 86_400_000 + i * 3_600_000, hora: 14 + i, gols: n <= 14 ? (ganha ? p(1, 0) : p(0, 1)) : null });
      }
      r.splice(1, 0, r.pop()!);
    }
    const doTime = (n: number, t: TimeId) => jogos.find((x) => x.rodada === n && (x.mandante === t || x.visitante === t))!;
    const briga = (x: PartidaParaBriga) => brigaNosCorridos(x, jogos, times, 'A', { sobem: 0, caem: 3 });
    expect(briga(doTime(10, 'ONC'))).toBeNull();
    expect(briga(doTime(16, 'GAM'))).toMatchObject({ rodada: 16, ultimaRodada: 18, caem: 3 });
    expect(briga(doTime(18, 'GAM'))).not.toHaveProperty('rodada');
    const antes = [11, 12, 13, 14, 15].map((n) => briga(doTime(n, 'ONC'))).filter(Boolean);
    expect(antes.length).toBeLessThanOrEqual(1);
  });
});
