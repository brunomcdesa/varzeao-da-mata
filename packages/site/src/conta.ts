/**
 * Conta da Liga (ADR-0190). A Conta é onde o Vínculo mora: entra-se com Google ou com um link
 * mágico no e-mail, e cada @ entra na Conta uma vez só, pela DM. Com a Conta, qualquer aparelho
 * pega uma sessão de Jogador ("Usar este") e o resto do site segue com ela, como antes.
 *
 *   #/entrar           Entrar na Liga (Google ou e-mail)
 *   #/entrar/<token>   volta do e-mail ou do Google: troca o token pela sessão da Conta
 *   #/conta            Minha conta: os Jogadores da Conta e a troca rápida
 */
import { BASE_API, jogadores as jogadoresDaLiga, tecnicos as tecnicosDaLiga } from './dados.js';
import { Html, NOME_DA_POSICAO, curto, html } from './ui.js';
import type { JogadorPublico } from '@liga/shared';
import type { Pagina } from './paginas/tipos.js';
import { jogadorEmUso, linkParaONavegador, noInstagram, voltaSegura } from './contaRegras.js';

export { jogadorEmUso, linkParaONavegador, noInstagram, voltaSegura };

/** Sessão de Jogador deste aparelho (a mesma do Vínculo antigo, ADR-0013). */
export const CHAVE_VINCULO = 'varzeao:vinculo';
const CHAVE_CONTA = 'varzeao:conta';
/** Link de Vínculo aberto antes de entrar: vai junto no pedido de entrada (vale em outro navegador). */
const CHAVE_LINK_PENDENTE = 'varzeao:conta:link';
/** Para onde voltar depois de entrar (neste navegador). */
const CHAVE_VOLTA = 'varzeao:conta:volta';

export interface JogadorDaConta {
  jogadorId: string;
  username: string;
}
export interface ContaGuardada {
  contaSessao: string;
  email: string;
  jogadores: JogadorDaConta[];
}
interface Vinculo {
  sessao: string;
  jogadorId: string;
  username: string;
}

function ler<T>(k: string): T | null {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
function gravar(k: string, v: unknown) {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* sem armazenamento: vale só enquanto a página estiver aberta */
  }
}

async function api<T>(caminho: string, corpo: unknown): Promise<{ status: number; dados: T }> {
  const r = await fetch(`${BASE_API}${caminho}`, { method: 'POST', body: JSON.stringify(corpo), headers: { 'content-type': 'application/json' } });
  return { status: r.status, dados: (await r.json().catch(() => ({}))) as T };
}

let ativa = false;
/** A Conta só vale a partir da T5 (ADR-0190); main.ts liga quando o liga.json chega. */
export const definirContaNoSite = (sim: boolean) => {
  ativa = sim;
};
export const contaAtiva = () => ativa;

export const contaGuardada = (): ContaGuardada | null => ler<ContaGuardada>(CHAVE_CONTA);
const vinculoGuardado = (): Vinculo | null => ler<Vinculo>(CHAVE_VINCULO);

/** Guarda para onde voltar e o link pendente antes de ir ao Google ou ao e-mail. */
export function prepararEntrada(volta?: string, linkDeVinculo?: string) {
  const v = voltaSegura(volta);
  gravar(CHAVE_VOLTA, v ?? null);
  if (linkDeVinculo) gravar(CHAVE_LINK_PENDENTE, linkDeVinculo);
}

/** Troca o Jogador em uso neste aparelho por outro da Conta. */
export async function usarJogador(jogadorId: string): Promise<{ ok: boolean; erro?: string }> {
  const c = contaGuardada();
  if (!c) return { ok: false, erro: 'Entre na Liga primeiro.' };
  const r = await api<{ sessao?: string; jogadorId?: string; username?: string; erro?: string }>('conta/usar', { contaSessao: c.contaSessao, jogadorId }).catch(() => null);
  if (r?.status === 401) gravar(CHAVE_CONTA, null);
  if (!r?.dados.sessao) return { ok: false, erro: r?.dados.erro ?? 'Sem conexão com a Liga agora.' };
  gravar(CHAVE_VINCULO, { sessao: r.dados.sessao, jogadorId: r.dados.jogadorId!, username: r.dados.username ?? '' } satisfies Vinculo);
  return { ok: true };
}

/** Atualiza a lista de Jogadores da Conta (depois de um Vínculo novo, por exemplo). */
export async function atualizarConta(): Promise<ContaGuardada | null> {
  const c = contaGuardada();
  if (!c) return null;
  const r = await api<{ conta?: { email: string; jogadores: JogadorDaConta[] } }>('conta/eu', { contaSessao: c.contaSessao }).catch(() => null);
  if (r?.status === 401) {
    gravar(CHAVE_CONTA, null);
    return null;
  }
  if (!r?.dados.conta) return c;
  const nova = { ...c, ...r.dados.conta };
  gravar(CHAVE_CONTA, nova);
  return nova;
}

const G = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" style="vertical-align:-3px;margin-right:8px"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

let opcoes: Promise<{ google: boolean; email: boolean }> | null = null;
const opcoesDaConta = () =>
  (opcoes ??= fetch(`${BASE_API}conta/opcoes`)
    .then((r) => r.json() as Promise<{ google: boolean; email: boolean }>)
    .catch(() => ({ google: false, email: true })));

/**
 * O bloco de entrar (usado na página e no lugar do convite de Vínculo). `volta` e `link` seguem
 * junto para a Conta cair de volta onde a pessoa estava.
 */
export async function desenharEntrada(caixa: HTMLElement, o: { volta?: string | undefined; linkDeVinculo?: string | undefined; titulo?: string; intro?: string; erro?: string } = {}) {
  const ua = navigator.userAgent;
  const instagram = noInstagram(ua);
  const { google, email } = await opcoesDaConta();
  const antigo = vinculoGuardado();
  const abrirFora = linkParaONavegador(ua, location.href);
  const formEmail = html`<form class="form-entrar">
      <label><span>E-mail</span><input type="email" name="email" autocomplete="email" inputmode="email" required placeholder="voce@email.com" /></label>
      <p><button type="submit" class="botao largo">Mandar link de entrada</button></p>
      <p class="estado-entrar erro" role="status" aria-live="polite"></p>
    </form>
    <p class="legenda">Sem senha: o link vale 15 minutos e entra direto.</p>`;
  const botaoGoogle = google && !instagram ? html`<p><button type="button" class="botao secundario largo" data-acao="google">${new Html(G)}Continuar com Google</button></p>` : html``;
  const intro = antigo
    ? html`<h1 class="secao">Seu Jogador vem junto</h1>
        <p>Este navegador já está vinculado ao <strong>@${antigo.username}</strong>.</p>
        <p class="sucesso">Ao entrar, o Vínculo passa para a sua conta. Não precisa mandar DM de novo.</p>`
    : html`<h1 class="secao">${o.titulo ?? 'Entrar na Liga'}</h1>
        <p>${o.intro ?? 'Com a conta, o seu Jogador fica com você em qualquer celular, no App e no navegador.'}</p>`;
  const avisoInstagram = instagram
    ? html`<p class="aviso-instagram">Você está no navegador do Instagram. Aqui o Google não deixa entrar com a conta dele. Use o e-mail ou ${abrirFora
        ? html`<a href="${abrirFora}">abra no navegador</a>`
        : html`<button type="button" class="link" data-acao="como-abrir">abra no navegador</button>`}.</p>
      <p class="legenda como-abrir" hidden>Toque nos três pontinhos (•••) no canto da tela e escolha <strong>Abrir no navegador</strong>.</p>`
    : html``;
  caixa.innerHTML = html`${intro}${o.erro ? html`<p class="erro">${o.erro}</p>` : ''}${avisoInstagram}${botaoGoogle}${google && !instagram && email ? html`<p class="legenda centro">ou receba um link no e-mail</p>` : ''}${email ? formEmail : ''}`.s;

  caixa.querySelector('[data-acao="como-abrir"]')?.addEventListener('click', () => {
    const dica = caixa.querySelector<HTMLElement>('.como-abrir');
    if (dica) dica.hidden = false;
  });
  caixa.querySelector('[data-acao="google"]')?.addEventListener('click', () => {
    prepararEntrada(o.volta, o.linkDeVinculo);
    const u = new URL(`${BASE_API}conta/google`);
    const v = voltaSegura(o.volta);
    if (v) u.searchParams.set('volta', v);
    if (o.linkDeVinculo) u.searchParams.set('vinculo', o.linkDeVinculo);
    location.href = u.toString();
  });
  const form = caixa.querySelector<HTMLFormElement>('.form-entrar');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const botao = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    const estado = form.querySelector<HTMLElement>('.estado-entrar')!;
    botao.disabled = true;
    estado.textContent = '';
    prepararEntrada(o.volta, o.linkDeVinculo);
    const valor = String(new FormData(form).get('email') ?? '');
    const r = await api<{ ok?: boolean; email?: string; erro?: string }>('conta/email', {
      email: valor,
      ...(voltaSegura(o.volta) ? { volta: o.volta } : {}),
      ...(o.linkDeVinculo ? { vinculoToken: o.linkDeVinculo } : {}),
    }).catch(() => null);
    if (!r?.dados.ok) {
      botao.disabled = false;
      estado.textContent = r?.dados.erro ?? 'Sem conexão com a Liga agora. Tente de novo.';
      return;
    }
    const enviado = (destino: string) => {
      caixa.innerHTML = html`<h1 class="secao">Olha o seu e-mail</h1>
        <p class="sucesso">Mandamos um link para <strong>${destino}</strong>.</p>
        <p>Toque no link de "Varzeão da Mata" para entrar. Se não chegou em 1 minuto, olhe o Spam.</p>
        <p><button type="button" class="botao secundario largo" data-acao="de-novo">Mandar de novo</button></p>
        <p class="legenda">Pode abrir o link em qualquer navegador deste celular.</p>`.s;
      caixa.querySelector('[data-acao="de-novo"]')!.addEventListener('click', () => void desenharEntrada(caixa, o));
    };
    enviado(r.dados.email ?? valor);
  });
}

/** Lista dos Jogadores da Conta, com o "Em uso" e o "Usar este". */
let cartoes: Map<string, JogadorPublico> = new Map();
let tecnicosDaConta: Map<string, JogadorPublico> = new Map();
const linha = (id: string) => {
  const t = tecnicosDaConta.get(id);
  if (t) return html`<small>Técnico · ${curto(t.time)}</small>`;
  const j = cartoes.get(id);
  return j ? html`<small>${NOME_DA_POSICAO[j.posicao]} · ${curto(j.time)} · OVR ${j.ovr}</small>` : html``;
};

function desenharConta(caixa: HTMLElement, c: ContaGuardada, aviso = '') {
  const emUso = vinculoGuardado()?.jogadorId ?? null;
  caixa.innerHTML = html`<h1 class="secao">Minha conta <small>${c.email}</small></h1>
    ${aviso ? html`<p class="sucesso">${aviso}</p>` : ''}
    <h2 class="secao">Meus Jogadores</h2>
    ${c.jogadores.length
      ? html`<ul class="lista-jogadores-conta">${c.jogadores.map((j) =>
          j.jogadorId === emUso
            ? html`<li class="ativo"><a href="#/jogador/${j.jogadorId}"><strong>@${j.username}</strong>${linha(j.jogadorId)}</a><span class="selo-ativo">Em uso</span></li>`
            : html`<li><a href="#/jogador/${j.jogadorId}"><strong>@${j.username}</strong>${linha(j.jogadorId)}</a><button type="button" class="link" data-usar="${j.jogadorId}">Usar este</button></li>`,
        )}</ul>`
      : html`<p>Nenhum Jogador na conta ainda.</p>`}
    <p><a class="botao largo" href="#/jogadores">Vincular ${c.jogadores.length ? 'outro' : 'meu'} @ pela DM</a></p>
    <p class="legenda">Abra a página do seu Jogador ou Técnico e toque em Vincular. Cada @ é vinculado uma vez só, pela DM daquela conta do Instagram. Depois vale em todo aparelho em que você entrar.</p>
    <p class="estado-conta erro" role="status" aria-live="polite"></p>
    <p><button type="button" class="link" data-acao="sair">Sair da conta</button></p>
    <hr class="divisor-conta" />
    <div class="apagar-conta"><p><button type="button" class="link perigo" data-acao="apagar">Apagar minha conta</button></p></div>`.s;
  caixa.querySelector('[data-acao="apagar"]')!.addEventListener('click', () => confirmarApagar(caixa, c));
  for (const b of caixa.querySelectorAll<HTMLButtonElement>('[data-usar]')) {
    b.addEventListener('click', async () => {
      b.disabled = true;
      const r = await usarJogador(b.dataset.usar!);
      if (!r.ok) {
        caixa.querySelector('.estado-conta')!.textContent = r.erro ?? '';
        b.disabled = false;
        return;
      }
      desenharConta(caixa, contaGuardada() ?? c, 'Pronto! Este aparelho agora usa esse Jogador.');
    });
  }
  caixa.querySelector('[data-acao="sair"]')!.addEventListener('click', async () => {
    await api('conta/sair', { contaSessao: c.contaSessao, ...(vinculoGuardado() ? { sessao: vinculoGuardado()!.sessao } : {}) }).catch(() => null);
    gravar(CHAVE_CONTA, null);
    gravar(CHAVE_VINCULO, null);
    void desenharEntrada(caixa);
  });
}

/** Apagar a Conta a pedido (LGPD, ADR-0190): pede confirmação antes de chamar a borda. */
function confirmarApagar(caixa: HTMLElement, c: ContaGuardada) {
  const area = caixa.querySelector<HTMLElement>('.apagar-conta')!;
  area.innerHTML = html`<div class="caixa-apagar" role="alertdialog">
    <h2 class="secao">Apagar a conta?</h2>
    <p>Isso apaga o seu e-mail e a ligação desta conta com os seus @. Dá para entrar de novo depois, com uma conta nova.</p>
    <p><strong>Seu Jogador, o Time e o histórico ficam na Liga.</strong> Só deixam de abrir sozinhos neste e em outros aparelhos, até você vincular o @ de novo pela DM.</p>
    <p class="estado-apagar erro" role="status" aria-live="polite"></p>
    <p><button type="button" class="botao perigo largo" data-acao="apagar-sim">Sim, apagar minha conta</button></p>
    <p><button type="button" class="botao secundario largo" data-acao="apagar-nao">Cancelar</button></p>
  </div>`.s;
  area.querySelector('[data-acao="apagar-nao"]')!.addEventListener('click', () => desenharConta(caixa, c));
  const sim = area.querySelector<HTMLButtonElement>('[data-acao="apagar-sim"]')!;
  sim.addEventListener('click', async () => {
    sim.disabled = true;
    const r = await api<{ ok?: boolean; erro?: string }>('conta/apagar', { contaSessao: c.contaSessao, confirmar: 'APAGAR' }).catch(() => null);
    if (!r?.dados.ok) {
      // Sessão já vencida: a Conta nem existe mais para apagar.
      if (r?.status !== 401) {
        area.querySelector('.estado-apagar')!.textContent = r?.dados.erro ?? 'Sem conexão com a Liga agora. Tente de novo.';
        sim.disabled = false;
        return;
      }
    }
    gravar(CHAVE_CONTA, null);
    gravar(CHAVE_VINCULO, null);
    caixa.innerHTML = html`<h1 class="secao">Conta apagada</h1>
      <p class="sucesso">Pronto! Apagamos o seu e-mail e as ligações da conta.</p>
      <p>Seu Jogador continua na Liga. Quando quiser, é só entrar de novo.</p>
      <p><a class="botao largo" href="#/entrar">Entrar na Liga</a></p>`.s;
  });
}

/** #/entrar e #/entrar/<token>. */
const antesDaT5 = (main: HTMLElement) => {
  main.innerHTML = html`<section class="placa vazio"><h1 class="secao">Conta da Liga</h1><p>A Conta da Liga chega na T5. Até lá, o Vínculo continua pela página do seu Jogador.</p><p><a class="botao" href="#/jogadores">Buscar o meu Jogador</a></p></section>`.s;
};

export const paginaEntrar: Pagina = async (main, [token]) => {
  if (!ativa) return antesDaT5(main);
  if (token) history.replaceState(null, '', `${location.pathname}${location.search}#/entrar`);
  main.innerHTML = html`<section class="placa conta meu-personagem" aria-live="polite"></section>`.s;
  const caixa = main.querySelector<HTMLElement>('.conta')!;
  if (!token) {
    const c = contaGuardada();
    if (c) return void desenharConta(caixa, c);
    const erro = /erro=google/.test(location.hash) ? 'Não deu para entrar com o Google. Tente de novo ou use o e-mail.' : undefined;
    await desenharEntrada(caixa, { volta: ler<string>(CHAVE_VOLTA) ?? undefined, linkDeVinculo: ler<string>(CHAVE_LINK_PENDENTE) ?? undefined, ...(erro ? { erro } : {}) });
    return;
  }
  caixa.innerHTML = html`<h1 class="secao">Entrando na Liga…</h1><p>Só um instante.</p>`.s;
  const antigo = vinculoGuardado();
  const r = await api<{ contaSessao?: string; conta?: { email: string; jogadores: JogadorDaConta[] }; volta?: string; ativo?: Vinculo; erro?: string }>('conta/entrar', {
    token,
    ...(antigo ? { sessoesAntigas: [antigo.sessao] } : {}),
  }).catch(() => null);
  if (!r?.dados.contaSessao || !r.dados.conta) {
    caixa.innerHTML = html`<h1 class="secao">Não deu para entrar</h1>
      <p class="erro">${r?.dados.erro ?? 'Sem conexão com a Liga agora. Abra o link de novo.'}</p>
      <p><a class="botao" href="#/entrar">Pedir outro link</a></p>`.s;
    return;
  }
  const conta: ContaGuardada = { contaSessao: r.dados.contaSessao, ...r.dados.conta };
  gravar(CHAVE_CONTA, conta);
  gravar(CHAVE_LINK_PENDENTE, null);
  if (r.dados.ativo) gravar(CHAVE_VINCULO, r.dados.ativo);
  const emUso = jogadorEmUso(conta.jogadores, vinculoGuardado()?.jogadorId ?? null, r.dados.ativo?.jogadorId);
  if (emUso && emUso !== vinculoGuardado()?.jogadorId) await usarJogador(emUso);
  const volta = voltaSegura(r.dados.volta) ?? voltaSegura(ler<string>(CHAVE_VOLTA)) ?? (r.dados.ativo ? `#/jogador/${r.dados.ativo.jogadorId}` : '#/conta');
  gravar(CHAVE_VOLTA, null);
  const jogadorEmUsoAgora = vinculoGuardado()?.jogadorId;
  if (jogadorEmUsoAgora && aposEntrar?.(jogadorEmUsoAgora, volta)) return;
  location.replace(volta);
};

/** Depois de entrar, as Boas-vindas guiadas (ADR-0192) podem tomar a frente; main.ts liga. */
let aposEntrar: ((jogadorId: string, volta: string) => boolean) | null = null;
export const definirAposEntrar = (f: (jogadorId: string, volta: string) => boolean) => {
  aposEntrar = f;
};

/** #/conta: a Conta, ou a entrada se ainda não entrou. */
export const paginaConta: Pagina = async (main) => {
  if (!ativa) return antesDaT5(main);
  main.innerHTML = html`<section class="placa conta meu-personagem" aria-live="polite"></section>`.s;
  const caixa = main.querySelector<HTMLElement>('.conta')!;
  const c = contaGuardada();
  if (!c) return void (await desenharEntrada(caixa));
  cartoes = new Map((await jogadoresDaLiga().catch(() => [])).map((j) => [j.id, j]));
  tecnicosDaConta = new Map((await tecnicosDaLiga()).map((t) => [t.id, t]));
  desenharConta(caixa, c);
  const nova = await atualizarConta();
  if (!nova) return void (await desenharEntrada(caixa));
  desenharConta(caixa, nova);
};
