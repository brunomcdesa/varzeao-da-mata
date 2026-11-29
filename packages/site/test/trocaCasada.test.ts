import { describe, expect, it } from 'vitest';
import type { JogadorPublico, Posicao, TimeId } from '@liga/shared';
import { blocoDoOutroTime, type PainelDoTime } from '../src/painelDoTime.js';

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
