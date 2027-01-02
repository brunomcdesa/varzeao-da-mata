import { afterEach, describe, expect, it, vi } from 'vitest';
import { blocoDasPresencas, blocoDoPlanoT3, formacaoDoPainel, valorDoPainel, type PainelDoTime } from '../src/painelDoTime.js';
import { definirOnzeNoSite } from '../src/planoDoTime.js';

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

describe('Titulares fixados com 11 em campo (ADR-0148)', () => {
  afterEach(() => vi.unstubAllGlobals());
  const tecnico = { username: 'seu.tonho', apelido: null };
  const SETE = ['GOL', 'ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'];
  const com = (posicoes: string[], obrigatorio: boolean) =>
    ({
      ...painel('TECNICO', tecnico, obrigatorio),
      vagas: Object.fromEntries(posicoes.map((p) => [p, { ocupadas: 1, limite: 2, fila: 0 }])),
      elenco: posicoes.map((posicao, i) => ({ id: String(i + 1), nome: `Nome ${posicao}`, posicao, ovr: 65 })),
    }) as unknown as PainelDoTime;

  it('na T4 o Técnico vê as 7 Posições para fixar, até 5', () => {
    const form = desenho(com(SETE, true)).split('data-tipo="FIXADOS"')[1]!.split('</form>')[0]!;
    for (const p of SETE) expect(form).toContain(`Nome ${p}`);
    expect(form).toContain('data-maximo="5"');
    expect(form).toContain('até 5 que entram');
  });

  it('até a T3 seguem 4 Posições e até 3', () => {
    const form = desenho(com(['GOL', 'ZAG', 'MEI', 'ATA'], false)).split('data-tipo="FIXADOS"')[1]!.split('</form>')[0]!;
    expect(form.match(/type="checkbox"/g)).toHaveLength(4);
    expect(form).toContain('até 3 que entram');
  });

  it('o formulário manda os 5 marcados (3 até a T3)', () => {
    vi.stubGlobal('FormData', class { getAll = () => ['1', '2', '3', '4', '5']; });
    const form = (maximo: string) => ({ dataset: { tipo: 'FIXADOS', maximo } }) as unknown as HTMLFormElement;
    expect(valorDoPainel(form('5'))).toEqual(['1', '2', '3', '4', '5']);
    expect(valorDoPainel(form('3'))).toEqual(['1', '2', '3']);
  });
});

describe('Formação padrão no Plano do Time (ADR-0148)', () => {
  afterEach(() => definirOnzeNoSite(false));
  // Sem escolha do Técnico, a borda manda 2-2-2, que não existe com 11 em campo.
  const p = painel('TECNICO', { username: 'seu.tonho', apelido: null });

  it('na T4, Time sem Formação escolhida aparece na 4-4-2, já marcada no formulário', () => {
    definirOnzeNoSite(true);
    const s = desenho(p);
    expect(s).not.toContain('2-2-2');
    expect(s).toContain('Formação <strong>4-4-2</strong>');
    expect(s).toMatch(/value="4-4-2" checked/);
    expect(formacaoDoPainel(p)).toBe('4-4-2');
  });

  it('a Formação escolhida continua, e até a T3 o padrão segue 2-2-2', () => {
    expect(desenho(p)).toContain('Formação <strong>2-2-2</strong>');
    definirOnzeNoSite(true);
    expect(desenho({ ...p, plano: { ...p.plano!, formacao: '4-3-3' } })).toContain('Formação <strong>4-3-3</strong>');
  });
});

describe('Quem não pode ser fixado agora', () => {
  afterEach(() => definirOnzeNoSite(false));
  it('novato da Copa aparece travado com a estreia, e a lista diz as vagas da Formação', () => {
    definirOnzeNoSite(true);
    const p = painel('TECNICO', { username: 'seu.tonho', apelido: null });
    const s = desenho({
      ...p,
      vagas: { ATA: { ocupadas: 2, limite: 4, fila: 0 } } as unknown as PainelDoTime['vagas'],
      elenco: [{ id: '1', nome: 'Novato', posicao: 'ATA', ovr: 65 }, { id: '2', nome: 'Antigo', posicao: 'ATA', ovr: 66 }],
      plano: { ...p.plano!, formacao: '4-3-3', fixados: ['1', '2'], novatos: ['1'], estreia: 'LIGA' },
    });
    expect(s).toMatch(/value="1"\s+disabled/);
    expect(s).toContain('estreia na Fase de Liga');
    expect(s).toMatch(/value="2" checked/);
    expect(s).toContain('Vagas na 4-3-3: 1 goleiro, 2 zagueiros, 2 laterais, 1 volante, 2 meias, 2 pontas, 1 atacante.');
  });
});

describe('Presença no Plano do Time (ADR-0216)', () => {
  const base = painel('TECNICO', { username: 'seu.tonho', apelido: null });
  const p = {
    ...base,
    vagas: { ZAG: { ocupadas: 1, limite: 2, fila: 0 }, ATA: { ocupadas: 3, limite: 3, fila: 0 } },
    elenco: [['1', 'Ana', 'ATA'], ['2', 'Beto', 'ATA'], ['3', 'Caio', 'ZAG'], ['4', 'Duda', 'ATA']].map(([id, nome, posicao]) => ({ id, nome, posicao, ovr: 65 })),
    plano: { ...base.plano!, confirmados: ['1', '2', '3'], provavel: { titulares: [{ posicao: 'ATA', jogadorId: '1', ovr: 65 }], banco: ['2'] } },
  } as unknown as PainelDoTime;

  it('mostra quem confirmou, se vai jogar, e quem falta', () => {
    const s = blocoDasPresencas(p).s;
    expect(s).toContain('3 de 4 confirmaram');
    expect(s).toMatch(/Ana.*?Vai jogar/s);
    expect(s).toMatch(/Beto.*?Banco/s);
    expect(s).toMatch(/Caio.*?Fora deste jogo/s);
    expect(s).toMatch(/Falta confirmar:<\/strong> Duda/);
  });

  it('na lista de fixar, só quem confirmou aparece marcado', () => {
    const s = desenho(p);
    expect(s).toMatch(/data-confirmou="1" >/);
    expect(s).toMatch(/data-confirmou="4" hidden>/);
  });

  it('na lista de fixar, mostra há quantos jogos cada um está sem atuar (ADR-0043)', () => {
    const s = desenho({ ...p, elenco: p.elenco.map((x, k) => ({ ...x, ...(k < 3 ? { fora: k } : {}) })) }).split('data-tipo="FIXADOS"')[1]!;
    expect(s).toMatch(/Ana<\/strong><small>Atacante · OVR 65<\/small>/);
    expect(s).toMatch(/Beto<\/strong><small>Atacante · OVR 65 · 1 jogo sem atuar<\/small>/);
    expect(s).toMatch(/Caio<\/strong><small>Zagueiro · OVR 65 · 2 jogos sem atuar<\/small>/);
    expect(s).toMatch(/Duda<\/strong><small>Atacante · OVR 65<\/small>/);
  });

  it('todo mundo do Time com Vínculo vê, não só o Técnico', () => {
    for (const papel of ['JOGADOR', 'CAPITAO'] as const) expect(desenho({ ...p, papel })).toContain('3 de 4 confirmaram');
  });

  it('ninguém confirmou; e resposta antiga, sem a lista, não mostra nada', () => {
    expect(blocoDasPresencas({ ...p, plano: { ...p.plano!, confirmados: [] } }).s).toContain('Ninguém confirmou ainda');
    expect(blocoDasPresencas(base).s).toBe('');
  });
});
