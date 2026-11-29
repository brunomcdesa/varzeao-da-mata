import { describe, expect, it, vi } from 'vitest';
import type { JogadorPublico, Posicao, TimeId } from '@liga/shared';
// O escudo é desenhado em canvas (sem DOM no teste).
vi.mock('../src/ui.js', async (original) => ({ ...(await original<typeof import('../src/ui.js')>()), escudoImg: () => '' }));
import { blocoDisponiveis, blocoDoOutroTime, type PainelDoTime } from '../src/painelDoTime.js';

const j = (id: string, time: TimeId, posicao: Posicao, ovr = 66, apelido: string | null = null) => ({ id, username: `u${id}`, apelido, time, posicao, ovr }) as JogadorPublico;
const LIMITE: Record<Posicao, number> = { GOL: 2, ZAG: 4, MEI: 4, ATA: 4 };
const capivara = [j('1', 'CAP', 'ATA', 70, 'Mu_27'), j('2', 'CAP', 'ZAG', 72, 'Layon'), j('3', 'CAP', 'GOL', 63)];
const onca = [j('10', 'ONC', 'ATA', 72), j('11', 'ONC', 'ATA', 61), j('12', 'ONC', 'MEI', 69)];
const tecnicoDaOnca = { papel: 'TECNICO', time: 'ONC', pedidos: [] } as unknown as PainelDoTime;

describe('Troca casada de quem decide (ADR-0111)', () => {
  it('o Técnico vê, no outro Time, a Troca casada com os pares da mesma Posição', () => {
    const s = blocoDoOutroTime('CAP', null, tecnicoDaOnca, capivara, {}, 'Fulano', LIMITE, null, onca).s;
    expect(s).toContain('data-tipo="CONVIDAR"');
    expect(s).toContain('data-tipo="TROCA_PROPOR"');
    // Cada opção já é o par: o meu primeiro, o deles depois (o formato que a borda aceita).
    expect(s).toContain('value="10:1"');
    expect(s).toContain('value="11:1"');
    expect(s).toContain('Mu_27 por @u10 (OVR 72)');
    // Sem par na mesma Posição (o zagueiro e o goleiro da Capivara), não aparece.
    expect(s).not.toMatch(/value="\d+:2"/);
    expect(s).not.toMatch(/value="\d+:3"/);
  });

  it('sem ninguém da mesma Posição no meu Time, só o Convite', () => {
    const s = blocoDoOutroTime('CAP', null, tecnicoDaOnca, capivara, {}, null, LIMITE, null, [j('12', 'ONC', 'MEI', 69)]).s;
    expect(s).toContain('data-tipo="CONVIDAR"');
    expect(s).not.toContain('data-tipo="TROCA_PROPOR"');
  });

  it('o Jogador continua propondo a troca dele mesmo', () => {
    const eu = onca[0]!;
    const s = blocoDoOutroTime('CAP', eu, null, capivara, {}, null, LIMITE).s;
    expect(s).toContain(`data-tipo="TROCA_PROPOR" data-eu="${eu.id}"`);
    expect(s).not.toContain('data-tipo="CONVIDAR"');
  });
});

const pessoa = (x: JogadorPublico, vinculo = true) => ({ id: x.id, nome: x.apelido ?? `@${x.username}`, posicao: x.posicao, ovr: x.ovr, time: x.time, vinculo });
const vagas = (ocupadas: Partial<Record<Posicao, number>>) =>
  Object.fromEntries((['GOL', 'ZAG', 'MEI', 'ATA'] as const).map((p) => [p, { ocupadas: ocupadas[p] ?? 0, limite: LIMITE[p], fila: 0 }])) as PainelDoTime['vagas'];

describe('Vínculo à vista para quem decide (ADR-0123)', () => {
  const painel = {
    papel: 'TECNICO',
    time: 'ONC',
    pedidos: [],
    convites: [],
    // Na Onça: o 10 tem Vínculo, o 11 não.
    elenco: [pessoa(onca[0]!, true), pessoa(onca[1]!, false), pessoa(onca[2]!, true)],
    vagas: vagas({ ATA: 4, MEI: 1, ZAG: 1 }),
    // Na Capivara: Mu_27 tem Vínculo e a troca livre; Layon tem Vínculo mas já usou a troca; o goleiro não tem Vínculo.
    disponiveis: [pessoa(capivara[0]!)],
    vinculadosDeFora: ['1', '2'],
  } as unknown as PainelDoTime;

  it('na página do outro Time, o Convidar marca o Vínculo e a Troca casada só tem pares possíveis', () => {
    const s = blocoDoOutroTime('CAP', null, painel, capivara, {}, null, LIMITE, null, onca).s;
    expect(s).toContain('Mu_27 (Atacante, OVR 70) · tem Vínculo');
    expect(s).toContain('Layon (Zagueiro, OVR 72) · já usou a troca');
    expect(s).toContain('@u3 (Goleiro, OVR 63) · sem Vínculo');
    // Quem tem Vínculo vem antes de quem não tem.
    expect(s.indexOf('Layon')).toBeLessThan(s.indexOf('@u3'));
    // Só o meu atacante com Vínculo (o 10) entra no par; o 11 não.
    expect(s).toContain('value="10:1"');
    expect(s).not.toContain('value="11:1"');
  });

  it('em Meu Time: vaga no Time, Convidar; Posição cheia, Troca casada só com quem tem Vínculo', () => {
    const p = { ...painel, disponiveis: [pessoa(capivara[0]!), pessoa(capivara[1]!)] } as PainelDoTime;
    const s = blocoDisponiveis(p).s;
    // Zagueiro (o Layon): a Onça tem vaga, então Convidar.
    expect(s).toContain('<input type="hidden" name="valor" value="2" />');
    // Atacante (o Mu_27): a Onça está cheia, então Troca casada com o 10 (o 11 não tem Vínculo).
    expect(s).toContain('value="10:1"');
    expect(s).not.toContain('value="11:1"');
    expect(blocoDisponiveis(p, 'ZAG').s).not.toContain('Mu_27');
    expect(blocoDisponiveis(p, '', 'COPA').s).not.toContain('data-tipo=');
  });
});
