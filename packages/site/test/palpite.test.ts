import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PartidaNoCalendario, PartidaPublica } from '@liga/shared';

const enviar = vi.fn();
// Sem navegador no teste: os módulos do site leem as <meta> da página ao carregar.
vi.stubGlobal('document', { querySelector: () => null });
vi.mock('../src/meuPersonagem.js', () => ({ enviarEscolhaDoVinculo: enviar, jogadorVinculado: () => '9' }));

const { blocoDoPalpite, ligarPalpite, meuPalpite, palpiteAberto, seloDoPalpite } = await import('../src/palpite.js');

const APITO = '2026-12-28T17:00:00.000Z';
const p = { id: 7, apito: APITO, mandante: 'SUC', visitante: 'JAC', situacao: 'AGENDADA', palpite: true, escalacoes: null, resultado: null } as unknown as PartidaPublica;
const jogo = p as unknown as PartidaNoCalendario;

beforeEach(() => {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-28T12:00:00Z'));
  enviar.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.stubGlobal('localStorage', undefined);
});

/** A página com o formulário, o mínimo que ligarPalpite usa. */
function pagina(mandante: number, visitante: number) {
  let aoEnviar: (e: { preventDefault(): void }) => void = () => {};
  const botao = { disabled: false, textContent: 'Palpitar' };
  const estado = { textContent: '', className: '' };
  const form = {
    dataset: { partida: '7' },
    querySelector: (s: string) => (s === 'button' ? botao : { valueAsNumber: s.includes('mandante') ? mandante : visitante }),
    addEventListener: (_: string, f: typeof aoEnviar) => void (aoEnviar = f),
  };
  const raiz = { querySelector: (s: string) => (s === '.form-palpite' ? form : estado) } as unknown as HTMLElement;
  const preventDefault = vi.fn();
  return { raiz, botao, estado, preventDefault, enviar: () => aoEnviar({ preventDefault }) };
}

describe('Palpite no site (ADRs 0089 e 0215)', () => {
  it('fica aberto só até o Corte e só onde vale Palpite', () => {
    const t = Date.parse(APITO);
    expect(palpiteAberto(jogo, t - 31 * 60_000)).toBe(true);
    expect(palpiteAberto(jogo, t - 30 * 60_000)).toBe(false);
    expect(palpiteAberto({ apito: APITO }, t - 31 * 60_000)).toBe(false);
  });

  it('com Vínculo mostra o formulário; sem Vínculo, como vincular', () => {
    expect(String(blocoDoPalpite(p, true))).toContain('class="form-palpite" data-partida="7"');
    const sem = String(blocoDoPalpite(p, false));
    expect(sem).not.toContain('<form');
    expect(sem).toContain('vincule o seu Jogador');
  });

  it('depois do Corte avisa que fechou; depois do Apito, some', () => {
    vi.setSystemTime(new Date(Date.parse(APITO) - 10 * 60_000));
    expect(String(blocoDoPalpite(p, true))).toContain('fecharam no Corte');
    vi.setSystemTime(new Date(APITO));
    expect(String(blocoDoPalpite(p, true))).toBe('');
  });

  it('o botão envia, guarda o Palpite e a lista passa a lembrá-lo', async () => {
    enviar.mockResolvedValue({ ok: true, aplicada: true, mensagem: 'Palpite salvo: 2 a 1.' });
    expect(String(seloDoPalpite(jogo))).toContain('Dê seu Palpite');
    const x = pagina(2, 1);
    ligarPalpite(x.raiz);
    x.enviar();
    expect(x.preventDefault).toHaveBeenCalled();
    expect(enviar).toHaveBeenCalledWith('PALPITE', '7:2-1');
    await vi.waitFor(() => expect(x.estado.textContent).toBe('Palpite salvo: 2 a 1.'));
    expect(x.botao).toEqual({ disabled: false, textContent: 'Mudar Palpite' });
    expect(meuPalpite(7)).toEqual({ mandante: 2, visitante: 1 });
    expect(String(seloDoPalpite(jogo))).toContain('Seu Palpite: 2 × 1');
  });

  it('recusado não fica guardado', async () => {
    enviar.mockResolvedValue({ ok: false, aplicada: false, mensagem: 'Os Palpites desse jogo fecharam no Corte.' });
    const x = pagina(0, 0);
    ligarPalpite(x.raiz);
    x.enviar();
    await vi.waitFor(() => expect(x.estado.className).toBe('estado-escolha erro'));
    expect(meuPalpite(7)).toBeNull();
  });
});
