import { describe, expect, it } from 'vitest';
import { planoDaEscalacao } from '../src/painelDoTime.js';

describe('Plano na cartela da Escalação (ADRs 0203 e 0240)', () => {
  it('mostra a Pressão junto da Formação e da Postura', () => {
    const s = planoDaEscalacao({ formacao: '4-3-3', postura: 'OFENSIVA', pressao: 'ALTA' }).s;
    expect(s).toMatch(/Formação.*4-3-3.*Postura.*Ofensiva.*Pressão.*Alta/s);
  });

  it('sem Pressão na Partida (Mata-mata, Amistoso, até a T4), não mostra', () => {
    expect(planoDaEscalacao({ formacao: '4-4-2', postura: 'EQUILIBRADA' }).s).not.toContain('Pressão');
  });
});
