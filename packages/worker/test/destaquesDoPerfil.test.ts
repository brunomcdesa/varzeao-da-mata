import { describe, expect, it } from 'vitest';
import { FALA_DO_TIME } from '@liga/shared';
import { EXEMPLO_DE_INSCRICAO, POSICOES_NO_DESTAQUE, SERIES_NO_DESTAQUE } from '@liga/renderer/destaquesDoPerfil';
import { interpretar, interpretarNaT4 } from '../src/comandos.js';

/** O que os Stories ensinam a escrever o leitor de comentários entende (ADR-0109). */
describe('Destaques do perfil: o que o Story ensina, o Varzeão entende', () => {
  it('o exemplo de Inscrição', () => {
    expect(interpretar(EXEMPLO_DE_INSCRICAO)).toEqual({ tipo: 'INSCRICAO', time: 'CAP', posicao: 'ATA' });
  });

  it('cada jeito de escrever a Posição', () => {
    for (const p of POSICOES_NO_DESTAQUE) for (const e of p.escreva) expect(interpretarNaT4(`ENTRO CAPIVARA ${e}`)).toEqual({ tipo: 'INSCRICAO', time: 'CAP', posicao: p.posicao });
  });

  it('o nome do bicho de cada Time, como aparece no Story', () => {
    for (const t of [...SERIES_NO_DESTAQUE.A, ...SERIES_NO_DESTAQUE.B]) expect(interpretar(`ENTRO ${FALA_DO_TIME[t].curto.toUpperCase()} ATA`)).toEqual({ tipo: 'INSCRICAO', time: t, posicao: 'ATA' });
  });
});
