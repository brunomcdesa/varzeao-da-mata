import { describe, expect, it } from 'vitest';
import { blocoDoPlanoT3, type PainelDoTime } from '../src/painelDoTime.js';

const painel = (papel: PainelDoTime['papel'], tecnico: PainelDoTime['tecnico'], obrigatorio = true): PainelDoTime =>
  ({
    papel,
    tecnicoObrigatorio: obrigatorio,
    time: 'ONC',
    tecnico,
    capitao: 'cap-ata',
    jogo: null,
    plano: { postura: 'EQUILIBRADA', formacao: '2-2-2', fixados: [], escanteio: [], marcacao: null, sugestao: { postura: 'OFENSIVA' } },
    elenco: [],
    vagas: {},
  }) as unknown as PainelDoTime;
const desenho = (p: PainelDoTime) => blocoDoPlanoT3(p, new Date('2026-12-09T12:00:00Z')).s;

describe('Plano do Time sem poderes do Capitão (ADR-0158)', () => {
  it('Capitão de Time sem Técnico só vê: o Time joga no padrão e não há formulário de plano', () => {
    const s = desenho(painel('CAPITAO', null));
    expect(s).toContain('Sem Técnico');
    expect(s).toContain('O Time joga no padrão');
    expect(s).toContain('Um Técnico decide Postura, Formação e fixados');
    expect(s).not.toContain('Mudar o plano');
    expect(s).not.toContain('data-tipo="POSTURA"');
    expect(s).not.toContain('ciclo-de-posturas');
  });

  it('Capitão de Time com Técnico não sugere mais: só o Técnico muda o plano', () => {
    const s = desenho(painel('CAPITAO', { username: 'seu.tonho', apelido: null }));
    expect(s).toContain('Só o Técnico muda o plano');
    expect(s).not.toContain('Sugerir');
    expect(s).not.toContain('Capitão sugere');
    expect(s).not.toContain('data-tipo="FORMACAO"');
  });

  it('o Técnico decide, vê os formulários e o ciclo do Bônus tático', () => {
    const s = desenho(painel('TECNICO', { username: 'seu.tonho', apelido: null }));
    expect(s).toContain('Mudar o plano');
    expect(s).toContain('data-tipo="POSTURA"');
    expect(s).toContain('Bônus tático');
    expect(s).toMatch(/Ofensiva.*vence.*Equilibrada.*vence.*Defensiva.*vence.*Ofensiva/s);
  });

  it('quem é só Jogador do Time com Técnico não vê o Bônus tático', () => {
    expect(desenho(painel('JOGADOR', { username: 'seu.tonho', apelido: null }))).not.toContain('ciclo-de-posturas');
  });

  it('até a T3 nada muda: Capitão sem Técnico ainda decide e sugere', () => {
    const sem = desenho(painel('CAPITAO', null, false));
    expect(sem).toContain('Mudar o plano');
    expect(sem).not.toContain('ciclo-de-posturas');
    expect(sem).not.toContain('O Time joga no padrão');
    const com = desenho(painel('CAPITAO', { username: 'seu.tonho', apelido: null }, false));
    expect(com).toContain('Sugerir');
  });
});
