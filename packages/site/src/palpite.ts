/**
 * Palpite do placar (ADR-0089, ADR-0215): o formulário na página da Partida, o convite nas listas
 * e o último Palpite deste navegador. Vai pela borda como escolha do site ("partida:2-1").
 */
import type { PartidaNoCalendario, PartidaPublica } from '@liga/shared';
import { contaAtiva } from './conta.js';
import { lugarDoVinculo } from './contaRegras.js';
import { enviarEscolhaDoVinculo } from './meuPersonagem.js';
import { curto, html, type Html } from './ui.js';

const CORTE_MS = 30 * 60_000;
/** Os Palpites deste navegador, por Partida (o formulário já vem preenchido). */
const CHAVE = 'varzeao:palpites';

export interface PlacarDoPalpite {
  mandante: number;
  visitante: number;
}

/** A Partida ainda aceita Palpite: a partir da T3, até o Corte. */
export const palpiteAberto = (p: Pick<PartidaNoCalendario, 'palpite' | 'apito'>, agora = Date.now()): boolean =>
  p.palpite === true && agora < Date.parse(p.apito) - CORTE_MS;

function guardados(): Record<string, PlacarDoPalpite> {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Record<string, PlacarDoPalpite>;
  } catch {
    return {};
  }
}

export const meuPalpite = (partidaId: number): PlacarDoPalpite | null => guardados()[partidaId] ?? null;

function guardarPalpite(partidaId: number, x: PlacarDoPalpite): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ ...guardados(), [partidaId]: x }));
  } catch {
    /* sem armazenamento: o Palpite vale do mesmo jeito */
  }
}

/** Selo da lista de jogos: convida, ou lembra o Palpite já dado. */
export function seloDoPalpite(p: PartidaNoCalendario): Html | '' {
  if (!palpiteAberto(p)) return '';
  const meu = meuPalpite(p.id);
  return meu ? html`<span class="selo-palpite dado">Seu Palpite: ${meu.mandante} × ${meu.visitante}</span>` : html`<span class="selo-palpite">Dê seu Palpite</span>`;
}

/** O bloco da página da Partida antes do Apito: formulário, convite para vincular ou o aviso de que fechou. */
export function blocoDoPalpite(p: PartidaPublica, vinculado: boolean): Html | '' {
  if (!p.palpite || Date.now() >= Date.parse(p.apito)) return '';
  const meu = meuPalpite(p.id);
  const aberto = palpiteAberto(p);
  const regra = html`<p class="legenda">Resultado certo vale 2 Moedas; placar exato, 5. Até 10 Moedas de Palpite por dia.</p>`;
  return html`<section class="placa palpite" aria-labelledby="titulo-palpite">
    <h2 id="titulo-palpite" class="secao">Seu Palpite <small>${aberto ? 'até 30 minutos antes do apito' : 'encerrado'}</small></h2>
    ${!aberto
      ? html`<p>${meu && vinculado ? `Você palpitou ${meu.mandante} × ${meu.visitante}. ` : ''}Os Palpites desse jogo fecharam no Corte.</p>`
      : vinculado
        ? html`<form class="form-palpite" data-partida="${p.id}">
            <label><span>${curto(p.mandante)}</span><input type="number" name="mandante" min="0" max="20" value="${meu?.mandante ?? ''}" required inputmode="numeric" /></label>
            <span aria-hidden="true">×</span>
            <label><span>${curto(p.visitante)}</span><input type="number" name="visitante" min="0" max="20" value="${meu?.visitante ?? ''}" required inputmode="numeric" /></label>
            <button type="submit" class="botao">${meu ? 'Mudar Palpite' : 'Palpitar'}</button>
          </form>
          ${regra}
          <p class="estado-escolha" role="status" aria-live="polite"></p>`
        : html`<p>Para palpitar, vincule o seu Jogador ${lugarDoVinculo(contaAtiva())}.</p>
          <p><a class="botao" href="${contaAtiva() ? '#/entrar' : '#/jogadores'}">${contaAtiva() ? 'Entrar na Liga' : 'Achar o meu Jogador'}</a></p>
          ${regra}`}
  </section>`;
}

/** Liga o formulário da página da Partida. */
export function ligarPalpite(raiz: HTMLElement): void {
  const form = raiz.querySelector<HTMLFormElement>('.form-palpite');
  if (!form) return;
  const partidaId = Number(form.dataset.partida);
  const botao = form.querySelector<HTMLButtonElement>('button')!;
  const estado = raiz.querySelector<HTMLElement>('.palpite .estado-escolha')!;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const x = {
      mandante: form.querySelector<HTMLInputElement>('[name="mandante"]')!.valueAsNumber,
      visitante: form.querySelector<HTMLInputElement>('[name="visitante"]')!.valueAsNumber,
    };
    botao.disabled = true;
    estado.textContent = 'Enviando...';
    estado.className = 'estado-escolha';
    void enviarEscolhaDoVinculo('PALPITE', `${partidaId}:${x.mandante}-${x.visitante}`).then((r) => {
      if (r.ok) {
        guardarPalpite(partidaId, x);
        botao.textContent = 'Mudar Palpite';
      }
      botao.disabled = false;
      estado.textContent = r.mensagem;
      estado.className = `estado-escolha ${r.ok ? 'sucesso' : 'erro'}`;
    });
  });
}
