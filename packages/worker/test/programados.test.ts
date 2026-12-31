import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { writeFile } from 'node:fs/promises';
import { dispararProgramadosAgora, programadosDaVez, type ReelsProgramado } from '@liga/shared';
import type { Banco } from '../src/banco.js';
import { criarTemporada } from '../src/calendario.js';
import { AgendaNaMemoria, PastaLocal, type ItemDaAgenda } from '../src/nuvem.js';
import { jobProgramados, legendaDaAbertura, legendaDaAberturaT3, legendaDaAberturaT4, legendaDasNovidades, legendaDasNovidadesT3 } from '../src/programados.js';
import { REELS_PROGRAMADOS } from '@liga/shared';
import { dadosDoPerfilDoTime, legendaDaMudancaDeEndereco, legendaDosAmistosos, legendaDoPerfilDoTime, legendaDoRebalanceamentoT2 } from '../src/programados.js';
import { definirPerfilDoTime } from '../src/perfilDoTime.js';
import type { Instagram } from '../src/instagram.js';
import { bancoDeTeste } from './banco-de-teste.js';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const LISTA: ReelsProgramado[] = [{ id: 'abertura-t2', ref: 2001, publicarEm: '2026-11-17T15:00:00Z' }];

let banco: Banco;
beforeEach(async () => {
  banco = await bancoDeTeste();
});
afterEach(async () => {
  await banco.fechar();
});

/** Instagram de mentira: conta os containers criados. */
function igFalso() {
  const containers: { legenda: string }[] = [];
  const ig = {
    criarReels: async (o: { legenda: string }) => (containers.push(o), `c${containers.length}`),
    esperarContainer: async () => {},
  } as unknown as Instagram;
  return { ig, containers };
}

describe('Reels Programados (ADR-0051)', () => {
  it('janela: grava de 2 h antes até 1 h depois; a borda dispara 90 e 60 min antes', () => {
    expect(programadosDaVez(new Date('2026-11-17T12:59:00Z'), LISTA)).toEqual([]);
    expect(programadosDaVez(new Date('2026-11-17T13:00:00Z'), LISTA)).toHaveLength(1);
    expect(programadosDaVez(new Date('2026-11-17T15:59:00Z'), LISTA)).toHaveLength(1);
    expect(programadosDaVez(new Date('2026-11-17T16:00:00Z'), LISTA)).toEqual([]);
    expect(dispararProgramadosAgora(new Date('2026-11-17T13:30:00Z'), LISTA)).toBe(true);
    expect(dispararProgramadosAgora(new Date('2026-11-17T14:00:00Z'), LISTA)).toBe(true);
    expect(dispararProgramadosAgora(new Date('2026-11-17T14:30:00Z'), LISTA)).toBe(false);
  });

  it('grava com a estreia da Temporada nova, agenda no horário e não repete', async () => {
    await criarTemporada(banco, { numero: 2, primeiraRodada: '2026-11-19', seed: 1 });
    const agenda = new AgendaNaMemoria();
    const armazenamento = new PastaLocal(await mkdtemp(join(tmpdir(), 'prog-')));
    const { ig, containers } = igFalso();
    const gravados: string[] = [];
    const c = {
      banco, agenda, armazenamento, ig, lista: LISTA,
      agora: () => new Date('2026-11-17T13:30:00Z'),
      log: () => {},
      gravar: async (id: string, o: { estreia: string }, saida: string) => {
        gravados.push(`${id}:${o.estreia}`);
        await writeFile(saida, 'mp4 de mentira');
      },
    };
    expect(await jobProgramados(c)).toEqual(['abertura-t2']);
    expect(gravados).toEqual(['abertura-t2:2026-11-19']);
    const chaves = await agenda.listar('agenda/');
    expect(chaves).toHaveLength(1);
    const item = (await agenda.ler<ItemDaAgenda>(chaves[0]!))!;
    expect(item).toMatchObject({ tipo: 'APRESENTACAO', ref: 2001, containerId: 'c1', publicarEm: '2026-11-17T15:00:00.000Z' });
    expect(containers[0]!.legenda).toContain('Temporada 2');
    // A reserva (60 min antes) não grava de novo.
    expect(await jobProgramados({ ...c, agora: () => new Date('2026-11-17T14:00:00Z') })).toEqual([]);
    expect(gravados).toHaveLength(1);
  });

  it('atrasado: publica logo; fora da janela não faz nada', async () => {
    const agenda = new AgendaNaMemoria();
    const armazenamento = new PastaLocal(await mkdtemp(join(tmpdir(), 'prog-')));
    const { ig } = igFalso();
    const gravar = async (_id: string, _o: { estreia: string }, saida: string) => writeFile(saida, 'x');
    expect(await jobProgramados({ banco, agenda, armazenamento, ig, gravar, lista: LISTA, agora: () => new Date('2026-11-17T12:00:00Z'), log: () => {} })).toEqual([]);
    expect(await jobProgramados({ banco, agenda, armazenamento, ig, gravar, lista: LISTA, agora: () => new Date('2026-11-17T15:20:00Z'), log: () => {} })).toEqual(['abertura-t2']);
    const item = (await agenda.ler<ItemDaAgenda>((await agenda.listar('agenda/'))[0]!))!;
    expect(item.publicarEm).toBe('2026-11-17T15:21:00.000Z');
  });

  it('Novidades da T2 (ADR-0063): quatro Reels na quarta, cada um com a sua legenda', () => {
    const novidades = REELS_PROGRAMADOS.filter((p) => p.id.startsWith('novidades-') && !/^novidades-t[3-9]-/.test(p.id));
    expect(novidades.map((p) => p.id)).toEqual(['novidades-campo', 'novidades-capitao', 'novidades-jogador', 'novidades-site']);
    expect(new Set(REELS_PROGRAMADOS.map((p) => p.ref)).size).toBe(REELS_PROGRAMADOS.length);
    for (const p of novidades) {
      const l = legendaDasNovidades(p.id, '2026-11-19', p.publicarEm);
      expect(l.length).toBeLessThan(2200);
      expect(l).toContain('Estreia amanhã, quinta, 19/11');
      expect(l).not.toMatch(/undefined|@/);
    }
    expect(legendaDasNovidades('novidades-campo', '2026-11-19', novidades[0]!.publicarEm)).toContain('Às 14h: o Capitão.');
    expect(() => legendaDasNovidades('novidades-x', '2026-11-19', novidades[0]!.publicarEm)).toThrow();
  });

  it('legenda da Abertura: Grupos, quem cai, Inscrição e estreia (ADR-0064)', () => {
    const l = legendaDaAbertura(2, '2026-11-19');
    expect(l).toContain('Jacaré');
    expect(l).toContain('Grupo do Barro: Capivara');
    expect(l).toContain('Grupo do Galho: Preguiça');
    expect(l).toContain('Os 4 últimos de cada grupo caem e formam a Série B, que estreia na Temporada 3.');
    expect(l).toContain('das 11h às 18h');
    expect(l).not.toMatch(/Quati|15h às 18h/);
    expect(l).toContain('ENTRO + TIME + POSIÇÃO');
    expect(l).toContain('Estreia quinta, 19/11');
  });

  it('legenda da Abertura T4: Supercopa, Janela fechada e calendário correto (ADR-0118)', () => {
    const l = legendaDaAberturaT4({
      mandante: 'ONC',
      visitante: 'TAT',
      dia: '2026-12-13',
      estreiaDaCopa: '2026-12-15',
      estreiaDaLiga: '2026-12-18',
    });
    expect(l).toContain('Onça (campeão da Série A) × Tatu (campeão da Copa)');
    expect(l).toContain('domingo, 13/12, às 18h');
    expect(l).toContain('Janela de Transferências fica fechada até o fim da Supercopa');
    expect(l).toContain('terça, 15/12');
    expect(l).toContain('sexta, 18/12');
    expect(l).not.toMatch(/undefined|@/);
  });

  it('Rebalanceamento da T2 (ADR-0067): quarta 18/11 às 10h, antes das Novidades; legenda sem @', async () => {
    const p = REELS_PROGRAMADOS.find((x) => x.id === 'rebalanceamento-t2')!;
    expect(p.publicarEm).toBe('2026-11-18T13:00:00Z');
    const primeiraNovidade = REELS_PROGRAMADOS.filter((x) => x.id.startsWith('novidades-')).map((x) => Date.parse(x.publicarEm)).sort()[0]!;
    expect(Date.parse(p.publicarEm)).toBeLessThan(primeiraNovidade);
    const l = legendaDoRebalanceamentoT2({ movidos: 61, ficaram: 56, primos: [], estreia: '2026-11-19', primeiroJogoAs: 11 });
    expect(l).toContain('61 mudaram de Time e 56 ficaram');
    expect(l).toContain('Estreia quinta, 19/11, primeiro jogo às 11h');
    expect(l).not.toContain('@');
  });

  it('Mudança de Endereço (ADR-0104): segunda 23/11 às 22h10, logo depois de aprovado; legenda com o domínio novo e os passos do App', () => {
    const p = REELS_PROGRAMADOS.find((x) => x.id === 'mudanca-de-endereco')!;
    expect(p.publicarEm).toBe('2026-11-24T01:10:00Z');
    expect(new Set(REELS_PROGRAMADOS.map((x) => x.ref)).size).toBe(REELS_PROGRAMADOS.length);
    const l = legendaDaMudancaDeEndereco();
    expect(l).toContain('varzeaodamata.com.br');
    expect(l).toContain('Refaça o Vínculo');
    expect(l).toContain('Reative os Avisos');
    expect(l).toContain('Abas embaixo');
    expect(l).not.toContain('pages.dev');
  });

  it('Amistosos (ADR-0129): segunda 30/11 às 20h, véspera dos primeiros; legenda com o que vale e o que não vale', () => {
    const p = REELS_PROGRAMADOS.find((x) => x.id === 'amistosos')!;
    expect(p.publicarEm).toBe('2026-11-30T23:00:00Z');
    expect(new Set(REELS_PROGRAMADOS.map((x) => x.ref)).size).toBe(REELS_PROGRAMADOS.length);
    const l = legendaDosAmistosos();
    expect(l).toContain('Gol vale 2 Moedas'.replace('Gol', 'gol'));
    expect(l).toContain('assistência 1');
    expect(l).toContain('Não conta na Tabela');
    expect(l).toContain('#amistoso');
  });

  it('Perfil do Time (ADR-0100): segunda 23/11 às 11h, logo depois de aprovado; perfis do banco na ordem em que viraram oficiais', async () => {
    const p = REELS_PROGRAMADOS.find((x) => x.id === 'perfil-do-time')!;
    expect(p.publicarEm).toBe('2026-11-23T14:00:00Z');
    expect(new Set(REELS_PROGRAMADOS.map((x) => x.ref)).size).toBe(REELS_PROGRAMADOS.length);
    await definirPerfilDoTime(banco, 'JAC', 'jacareacc', { gravar: true, agora: new Date('2026-11-23T12:00:00Z') });
    await definirPerfilDoTime(banco, 'CAP', 'esporte_clube_capivara', { gravar: true, agora: new Date('2026-11-23T12:20:00Z') });
    await definirPerfilDoTime(banco, 'TAM', 'tamanduaofc', { gravar: true, agora: new Date('2026-11-23T12:10:00Z') });
    const d = await dadosDoPerfilDoTime(banco);
    expect(d.perfis.map((x) => x.time)).toEqual(['JAC', 'TAM', 'CAP']);
    expect(d.semPerfil).toHaveLength(13);
    expect(d.semPerfil).not.toContain('JAC');
    const l = legendaDoPerfilDoTime(d);
    expect(l).toContain('👉 Jacaré: @jacareacc');
    expect(l).toContain('Um perfil por Time: vale o primeiro que pedir.');
  });

  it('T3 (ADR-0092): Abertura sábado 21h e as quatro novidades no domingo, véspera da Copa', () => {
    const t3 = REELS_PROGRAMADOS.filter((p) => p.id.endsWith('-t3') || (p.id.startsWith('novidades-t3-') && p.id !== 'novidades-t3-loja2' && p.id !== 'novidades-t3-tecnico'));
    expect(t3.map((p) => [p.id, p.publicarEm])).toEqual([
      ['abertura-t3', '2026-11-29T00:00:00Z'],
      ['novidades-t3-campo', '2026-11-29T15:00:00Z'],
      ['novidades-t3-loja', '2026-11-29T17:00:00Z'],
      ['novidades-t3-palpite', '2026-11-29T19:00:00Z'],
      ['novidades-t3-capitao', '2026-11-29T21:00:00Z'],
    ]);
    for (const p of t3.slice(1)) {
      const l = legendaDasNovidadesT3(p.id, '2026-11-30', p.publicarEm);
      expect(l.length).toBeLessThan(2200);
      expect(l).toContain('A Copa começa amanhã, segunda, 30/11. A Fase de Liga, quinta, 03/12.');
      expect(l).not.toMatch(/undefined|NaN|@/);
    }
    expect(legendaDasNovidadesT3('novidades-t3-loja', '2026-11-30', t3[2]!.publicarEm)).toContain('10 Moedas por rodada');
    const ab = legendaDaAberturaT3(['CAP', 'ONC'], ['TAM', 'SUC'], '2026-11-30');
    expect(ab).toContain('Série A: Capivara e Onça');
    expect(ab).toContain('A Copa começa segunda, 30/11. A Fase de Liga começa quinta, 03/12');
    expect(ab).toContain('40 Moedas');
  });

  it('Técnico e Interesse (ADR-0111) sai domingo 29/11 às 10h, com a Janela aberta e a chamada da Copa', () => {
    const p = REELS_PROGRAMADOS.find((x) => x.id === 'novidades-t3-tecnico')!;
    expect(p.publicarEm).toBe('2026-11-29T13:00:00Z');
    const l = legendaDasNovidadesT3(p.id, '2026-11-30', p.publicarEm);
    expect(l).toContain('Para virar Técnico, peça na DM');
    expect(l).toContain('A Copa começa amanhã, segunda, 30/11.');
    expect(l.length).toBeLessThan(2200);
    expect(l).not.toMatch(/undefined|NaN|@/);
  });

  it('a segunda fase da Loja sai no dia da Rodada 4 da T3, às 10h, sem a chamada da Copa', () => {
    const p = REELS_PROGRAMADOS.find((x) => x.id === 'novidades-t3-loja2')!;
    expect(p.publicarEm).toBe('2026-12-06T13:00:00Z');
    const l = legendaDasNovidadesT3(p.id, '2026-11-30', p.publicarEm);
    expect(l).toContain('aviãozinho, mortal, joelhada ou dancinha');
    expect(l).not.toContain('Copa começa');
  });
});

describe('Reels de Ano Novo', () => {
  const p = REELS_PROGRAMADOS.find((x) => x.id === 'ano-novo-2027')!;

  it('dá para agendar horas antes e sai às 23h59 de Brasília, com a legenda e a capa dele', async () => {
    const agenda = new AgendaNaMemoria();
    const armazenamento = new PastaLocal(await mkdtemp(join(tmpdir(), 'prog-')));
    const { ig, containers } = igFalso();
    const gravar = async (_id: string, _o: { estreia: string }, saida: string) => writeFile(saida, 'x');
    const c = { banco, agenda, armazenamento, ig, gravar, lista: [p], log: () => {} };
    expect(await jobProgramados({ ...c, agora: () => new Date('2026-12-31T14:58:00Z') })).toEqual([]);
    expect(await jobProgramados({ ...c, agora: () => new Date('2026-12-31T19:30:00Z') })).toEqual(['ano-novo-2027']);
    expect(await jobProgramados({ ...c, agora: () => new Date('2027-01-01T01:29:00Z') })).toEqual([]);
    const item = (await agenda.ler<ItemDaAgenda>((await agenda.listar('agenda/'))[0]!))!;
    expect(item).toMatchObject({ ref: 2035, publicarEm: '2027-01-01T02:59:00.000Z' });
    expect(containers).toHaveLength(1);
    expect(containers[0]).toMatchObject({ capaEmMs: 14_000 });
    expect(containers[0]!.legenda).toContain('levantou a placa: +1');
    // Nome de Time na legenda chamaria comentário que a coleta lê como pedido.
    expect(containers[0]!.legenda).not.toMatch(/comenta/i);
  });
});

describe('Reserva no cron do GitHub (ADR-0051)', () => {
  it('todo Reels programado que ainda vai sair tem os disparos de 90 e 60 min antes no cron', async () => {
    const { readFileSync } = await import('node:fs');
    const yml = readFileSync(new URL('../../../.github/workflows/programados.yml', import.meta.url), 'utf8');
    const crons = [...yml.matchAll(/cron: '([^']+)'/g)].map((m) => m[1]!.split(' '));
    const bate = (campo: string, v: number) => campo === '*' || campo.split(',').map(Number).includes(v);
    const coberto = (d: Date) => crons.some(([mi, h, dia, mes]) => bate(mi!, d.getUTCMinutes()) && bate(h!, d.getUTCHours()) && bate(dia!, d.getUTCDate()) && bate(mes!, d.getUTCMonth() + 1));
    for (const p of REELS_PROGRAMADOS.filter((x) => Date.parse(x.publicarEm) > Date.parse('2026-11-25T00:00:00Z'))) {
      for (const antes of [90, 60]) expect(coberto(new Date(Date.parse(p.publicarEm) - antes * 60_000)), `${p.id} - ${antes} min`).toBe(true);
    }
  });
});

describe('Novidades da T4 (ADR-0157 e ADR-0158)', () => {
  it('os cinco no domingo da Supercopa (10h, 12h, 14h, 16h e 17h), com legenda própria', async () => {
    const { legendaDasNovidadesT4 } = await import('../src/programados.js');
    const t4 = REELS_PROGRAMADOS.filter((p) => p.id.startsWith('novidades-t4-') && !['novidades-t4-partida-longa', 'novidades-t4-onze', 'novidades-t4-expansao', 'novidades-t4-apoie', 'novidades-t4-ideias'].includes(p.id));
    expect(t4.map((p) => [p.id, p.publicarEm])).toEqual([
      ['novidades-t4-tecnico', '2026-12-13T13:00:00Z'],
      ['novidades-t4-uniforme', '2026-12-13T15:00:00Z'],
      ['novidades-t4-loja', '2026-12-13T17:00:00Z'],
      ['novidades-t4-loja2', '2026-12-13T19:00:00Z'],
      ['novidades-t4-treino', '2026-12-13T20:00:00Z'],
    ]);
    for (const p of t4) {
      const l = legendaDasNovidadesT4(p.id);
      expect(l.length).toBeLessThan(2200);
      expect(l).toContain('Link na bio.');
    }
    expect(legendaDasNovidadesT4('novidades-t4-tecnico')).toContain('Bônus tático');
    expect(legendaDasNovidadesT4('novidades-t4-tecnico')).toContain('Às 12h: o Uniforme.');
    expect(legendaDasNovidadesT4('novidades-t4-uniforme')).toContain('Às 14h: a Loja nova.');
    expect(legendaDasNovidadesT4('novidades-t4-loja2')).toContain('Rodada 4 (segunda, 21/12)');
    expect(legendaDasNovidadesT4('novidades-t4-loja2')).toContain('Às 17h: o Treino jogável.');
    expect(legendaDasNovidadesT4('novidades-t4-treino')).toContain('(4/4)');
  });

  it('o Onze em campo sai domingo 13/12, às 11h, depois do Técnico, e chama a Partida longa da 1 da tarde', async () => {
    const { legendaDasNovidadesT4 } = await import('../src/programados.js');
    const p = REELS_PROGRAMADOS.find((x) => x.id === 'novidades-t4-onze')!;
    const longa = REELS_PROGRAMADOS.find((x) => x.id === 'novidades-t4-partida-longa')!;
    const tecnico = REELS_PROGRAMADOS.find((x) => x.id === 'novidades-t4-tecnico')!;
    expect(p.publicarEm).toBe('2026-12-13T14:00:00Z');
    expect(Date.parse(tecnico.publicarEm)).toBeLessThan(Date.parse(p.publicarEm));
    expect(Date.parse(p.publicarEm)).toBeLessThan(Date.parse(longa.publicarEm));
    expect(new Set(REELS_PROGRAMADOS.map((x) => x.ref)).size).toBe(REELS_PROGRAMADOS.length);
    const l = legendaDasNovidadesT4(p.id);
    for (const t of ['11 contra 11', 'Lateral, Volante e Ponta', '4-1-2-1-2', 'ENTRO + Time + Posição', '30 vagas por Time', 'À 1 da tarde: a Partida longa.', 'Link na bio.']) expect(l).toContain(t);
    expect(l.length).toBeLessThan(2200);
    expect(l).not.toMatch(/undefined|NaN|@/);
  });

  it('a Partida longa sai domingo 13/12 à 1 da tarde, entre o Uniforme e a Loja, com a Supercopa das 18h na legenda', async () => {
    const { legendaDasNovidadesT4 } = await import('../src/programados.js');
    const p = REELS_PROGRAMADOS.find((x) => x.id === 'novidades-t4-partida-longa')!;
    expect(p.publicarEm).toBe('2026-12-13T16:00:00Z');
    expect(Date.parse(p.publicarEm)).toBeGreaterThan(Date.parse('2026-12-13T15:00:00Z'));
    expect(Date.parse(p.publicarEm)).toBeLessThan(Date.parse('2026-12-13T17:00:00Z'));
    expect(REELS_PROGRAMADOS.filter((x) => x.ref === p.ref)).toHaveLength(1);
    const l = legendaDasNovidadesT4(p.id);
    expect(l).toContain('de 5 para 8 minutos');
    expect(l).toContain('de 7 para 10 minutos, já com os pênaltis');
    expect(l).toContain('Supercopa abre a Temporada 4 hoje, às 18h');
    expect(l).toContain('Link na bio.');
    expect(l.length).toBeLessThan(2200);
    expect(l).not.toMatch(/undefined|NaN|@/);
  });

  it('a Expansão sai domingo 13/12 às 11h30, com os novos, promovidos e o motivo da permanência', async () => {
    const { legendaDasNovidadesT4 } = await import('../src/programados.js');
    const p = REELS_PROGRAMADOS.find((x) => x.id === 'novidades-t4-expansao')!;
    expect(p.publicarEm).toBe('2026-12-13T14:30:00Z');
    expect(REELS_PROGRAMADOS.filter((x) => x.ref === p.ref)).toHaveLength(1);
    const legenda = legendaDasNovidadesT4(p.id);
    for (const termo of ['Gato Preto', 'Rato', 'Escorpião', 'Aranha', 'ninguém caiu', 'Capivara', 'Tucano', 'dez times', 'duas vagas de acesso e duas de rebaixamento', 'Link na bio.']) {
      expect(legenda).toContain(termo);
    }
    expect(legenda.length).toBeLessThan(2200);
    expect(legenda).not.toMatch(/undefined|NaN|@/);
  });

  it('Apoie a Liga (ADR-0167): legenda com o porquê, o que ganha, como e a regra de ouro', async () => {
    const { legendaDasNovidadesT4 } = await import('../src/programados.js');
    const l = legendaDasNovidadesT4('novidades-t4-apoie');
    for (const t of ['Pix', 'Selo de Apoiador', 'Faixa da Mata', 'R$ 30', 'página Apoie', 'não compra OVR', 'Link na bio.']) expect(l).toContain(t);
    expect(l.length).toBeLessThan(2200);
  });
});
