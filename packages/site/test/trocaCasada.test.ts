import { describe, expect, it, vi } from 'vitest';
import type { JogadorPublico, Posicao, TimeId } from '@liga/shared';
// O escudo é desenhado em canvas (sem DOM no teste).
vi.mock('../src/ui.js', async (original) => ({ ...(await original<typeof import('../src/ui.js')>()), escudoImg: () => '' }));
import { abaContratacoes, blocoDisponiveis, blocoDoOutroTime, type PainelDoTime } from '../src/painelDoTime.js';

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

describe('Vínculo à vista e quem não tem Vínculo (ADRs 0123 e 0124)', () => {
  const painel = {
    papel: 'TECNICO',
    time: 'ONC',
    pedidos: [],
    convites: [],
    // Na Onça: o 10 tem Vínculo, o 11 não.
    elenco: [pessoa(onca[0]!, true), pessoa(onca[1]!, false), pessoa(onca[2]!, true)],
    vagas: vagas({ ATA: 4, MEI: 1, ZAG: 1 }),
    // Na Capivara: Mu_27 tem Vínculo e a troca livre; Layon já usou a troca; o goleiro não tem Vínculo (troca livre).
    disponiveis: [pessoa(capivara[0]!), pessoa(capivara[2]!, false)],
    vinculadosDeFora: ['1', '2'],
  } as unknown as PainelDoTime;

  it('na página do outro Time, o Convidar marca quem já usou a troca e quem não tem Vínculo', () => {
    const s = blocoDoOutroTime('CAP', null, painel, capivara, {}, null, LIMITE, null, onca).s;
    expect(s).toContain('Mu_27 (Atacante, OVR 70)</option>');
    expect(s).toContain('Layon (Zagueiro, OVR 72) · já usou a troca');
    expect(s).toContain('@u3 (Goleiro, OVR 63) · sem Vínculo: não precisa aceitar');
    // Quem já usou a troca vai para o fim.
    expect(s.indexOf('@u3 (Goleiro')).toBeLessThan(s.indexOf('Layon (Zagueiro'));
    // Na Troca casada, qualquer um do meu Time na Posição (com ou sem Vínculo).
    expect(s).toContain('value="10:1"');
    expect(s).toContain('value="11:1"');
  });

  it('em Meu Time: vaga no Time, Convidar; Posição cheia, Troca casada; quem não tem Vínculo vem marcado', () => {
    const p = { ...painel, disponiveis: [pessoa(capivara[0]!), pessoa(capivara[1]!, false)] } as PainelDoTime;
    const s = blocoDisponiveis(p).s;
    // Zagueiro (o Layon, sem Vínculo): a Onça tem vaga, então Convidar.
    expect(s).toContain('<input type="hidden" name="valor" value="2" />');
    expect(s).toContain('Zagueiro · Capivara · sem Vínculo');
    // Atacante (o Mu_27): a Onça está cheia, então Troca casada com qualquer atacante da Onça.
    expect(s).toContain('value="10:1"');
    expect(s).toContain('value="11:1"');
    expect(blocoDisponiveis(p, 'ZAG').s).not.toContain('Mu_27');
    expect(blocoDisponiveis(p, '', 'COPA').s).not.toContain('data-tipo=');
    // Times travados até a Supercopa (ADR-0237): aparecem sem botão.
    const travado = blocoDisponiveis(p, '', null, p.disponiveis!.map((x) => x.time)).s;
    expect(travado).not.toContain('data-tipo=');
    expect(travado).toContain('Time travado pelo Mundial ou pela Supercopa');
  });

  it('Posição que falta nas vagas do painel não derruba Meu Time', () => {
    const p = { ...painel, disponiveis: [pessoa(j('20', 'CAP', 'LAT', 71))] } as PainelDoTime;
    const s = blocoDisponiveis(p).s;
    expect(s).toContain('@u20');
    expect(s).not.toContain('data-tipo=');
  });

  it('a trava: em Contratações, quem decide vê quem querem levar, com Segurar e Liberar', () => {
    const p = { ...painel, saidas: [{ id: 9, jogador: pessoa(onca[1]!, false), para: 'CAP', expira: new Date(Date.now() + 3_600_000).toISOString() }] } as PainelDoTime;
    const s = abaContratacoes(p).s;
    expect(s).toContain('Querem levar do seu Time');
    expect(s).toContain('data-acao="CONVITE_ORIGEM" data-valor="RECUSAR:9">Segurar');
    expect(s).toContain('data-acao="CONVITE_ORIGEM" data-valor="ACEITAR:9">Liberar');
    expect(abaContratacoes(painel).s).not.toContain('Querem levar');
  });
});
