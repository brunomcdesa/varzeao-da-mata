/**
 * Boas-vindas guiadas e Dicas da Liga (ADR-0192), a partir da T5 com a Conta (ADR-0190).
 *
 *   #/boas-vindas   passos (boneco, camisa, apelido, confira); quem já personalizou vai às Dicas
 *   #/dicas         a caixinha de Dicas da Liga, com as novas da Temporada marcadas NOVA
 *
 * Tudo usa o mesmo pedido de perfil do Meu Personagem (visual, número e apelido de uma vez).
 */
import {
  APELIDO_MAX,
  BONECOS,
  CABELOS,
  NOME_DO_BONECO,
  NOME_DO_PENTEADO,
  PELES,
  PENTEADOS,
  dicaNova,
  dicasDaTemporada,
  precisaDosPassos,
  temporadaDoApp,
  validarApelido,
  type Aparencia,
  type Boneco,
  type JogadorPublico,
  type Penteado,
} from '@liga/shared';
import { ALTURA_SPRITE, LARGURA_SPRITE, aparencia, sprite, uniformeAgora, visualDoJogador, type Pose } from '@liga/renderer';
import { CHAVE_VINCULO, contaAtiva } from './conta.js';
import { BASE_API, ajustarLocalmente, jogadores, liga, tecnicos } from './dados.js';
import { Html, NOME_DA_POSICAO, curto, html } from './ui.js';
import type { Pagina } from './paginas/tipos.js';
import { estadoDasBoasVindas, voltaDepoisDasBoasVindas, type EstadoDasBoasVindas } from './boasVindasRegras.js';

export { estadoDasBoasVindas };

const CHAVE_ESTADO = (jogadorId: string) => `varzeao:boas-vindas:${jogadorId}`;
const CHAVE_DICAS_VISTAS = 'varzeao:dicas-vistas';
const CHAVE_VOLTA = 'varzeao:boas-vindas:volta';

function ler(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function gravar(k: string, v: string | null) {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* sem armazenamento */
  }
}
const vinculo = (): { sessao: string; jogadorId: string } | null => {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_VINCULO) ?? 'null') as { sessao: string; jogadorId: string } | null;
  } catch {
    return null;
  }
};

/** Se este Jogador ainda não passou pelas Boas-vindas neste aparelho (nem pediu "Fazer depois"). */
export const faltamBoasVindas = (jogadorId: string): boolean => contaAtiva() && estadoDasBoasVindas(ler(CHAVE_ESTADO(jogadorId))) === 'NOVO';
/** Pediu "Fazer depois": o Meu Personagem mostra o atalho para terminar. */
export const boasVindasAdiadas = (jogadorId: string): boolean => contaAtiva() && estadoDasBoasVindas(ler(CHAVE_ESTADO(jogadorId))) === 'DEPOIS';

/** Manda para as Boas-vindas guardando para onde voltar depois. */
export function irParaBoasVindas(volta: string) {
  gravar(CHAVE_VOLTA, volta);
  location.replace('#/boas-vindas');
}

/** Temporada das Dicas já vista neste aparelho (para o selo NOVA no menu). */
export const dicasNovasParaVer = (temporada: number): boolean => contaAtiva() && Number(ler(CHAVE_DICAS_VISTAS) ?? 0) < temporada && dicasDaTemporada(temporada).some((d) => dicaNova(d, temporada));

const marcar = (jogadorId: string, e: EstadoDasBoasVindas) => gravar(CHAVE_ESTADO(jogadorId), e);
const sair = (jogadorId: string) => {
  const v = voltaDepoisDasBoasVindas(ler(CHAVE_VOLTA), jogadorId);
  gravar(CHAVE_VOLTA, null);
  location.replace(v);
};

const antesDaT5 = (main: HTMLElement) => {
  main.innerHTML = html`<section class="placa vazio"><h1 class="secao">Dicas da Liga</h1><p>As Dicas da Liga chegam na T5, junto com a Conta da Liga.</p></section>`.s;
};

/** #/boas-vindas */
export const paginaBoasVindas: Pagina = async (main) => {
  if (!contaAtiva()) return antesDaT5(main);
  const v = vinculo();
  if (!v) return void location.replace('#/entrar');
  const todos = await jogadores();
  const j = todos.find((x) => x.id === v.jogadorId);
  if (!j) {
    // O Técnico não passa pelos passos (não joga): segue para onde ia (ADR-0238).
    if ((await tecnicos()).some((x) => x.id === v.jogadorId)) return sair(v.jogadorId);
    return void location.replace('#/conta');
  }
  if (!precisaDosPassos(j)) return void location.replace('#/dicas');
  desenharPassos(main, j, todos, v.sessao);
};

function desenharPassos(main: HTMLElement, j: JogadorPublico, todos: JogadorPublico[], sessao: string) {
  let passo = 1;
  let escolha: Required<Aparencia> = { penteado: 'CURTO', boneco: 'MASCULINO', ...aparencia(`@${j.username}`), ...(j.visual ?? {}) } as Required<Aparencia>;
  let numero: number | null = j.numero;
  let apelido = j.apelido ?? '';
  let erro = '';
  const usados = new Set(todos.filter((x) => x.time === j.time && x.id !== j.id && x.numero).map((x) => x.numero));
  const base = visualDoJogador(j.time, j.posicao, `@${j.username}`, uniformeAgora(j.time));
  const quem = html`<strong>${NOME_DA_POSICAO[j.posicao].toLowerCase()} da ${curto(j.time)}</strong>`;

  const barra = () => html`<div class="passos">${[1, 2, 3, 4].map((i) => html`<span class="${i <= passo ? 'feito' : ''}"></span>`)}</div><p class="passo-rotulo">Passo ${passo} de 4</p>`;
  const canvas = (pose: Pose) => html`<canvas class="pixel previa-boneco" data-pose="${pose}" width="${LARGURA_SPRITE * 8}" height="${ALTURA_SPRITE * 8}" aria-label="Como o seu boneco vai ficar"></canvas>`;
  const acoes = (proximo: string, voltar: boolean) => html`<div class="acoes">
      <button type="button" class="botao largo" data-acao="proximo">${proximo}</button>
      ${voltar ? html`<button type="button" class="botao secundario largo" data-acao="voltar">Voltar</button>` : ''}
      <p class="centro"><button type="button" class="link" data-acao="depois">Fazer depois</button></p>
    </div>`;
  const amostra = (grupo: 'pele' | 'cabelo', cor: string) =>
    html`<button type="button" class="amostra" data-${grupo}="${cor}" style="--amostra:${cor}" aria-pressed="${String(cor === escolha[grupo])}" aria-label="${grupo === 'pele' ? 'Pele' : 'Cabelo'} ${cor}"></button>`;

  const telas: Record<number, () => Html> = {
    1: () => html`${barra()}<h1 class="secao">Bem-vindo à Liga, @${j.username}!</h1>
      <p>Você é ${quem}. Primeiro, deixe o boneco com a sua cara.</p>
      ${canvas('FRENTE_PARADO')}
      <fieldset><legend>Boneco</legend><div class="cortes">${BONECOS.map((b) => html`<button type="button" class="corte" data-boneco="${b}" aria-pressed="${String(b === escolha.boneco)}">${NOME_DO_BONECO[b]}</button>`)}</div></fieldset>
      <fieldset><legend>Pele</legend><div class="amostras">${PELES.map((c) => amostra('pele', c))}</div></fieldset>
      <fieldset><legend>Cabelo</legend><div class="amostras">${CABELOS.map((c) => amostra('cabelo', c))}</div></fieldset>
      <fieldset><legend>Corte</legend><div class="cortes">${PENTEADOS.map((p) => html`<button type="button" class="corte" data-penteado="${p}" aria-pressed="${String(p === escolha.penteado)}">${NOME_DO_PENTEADO[p]}</button>`)}</div></fieldset>
      ${acoes('Próximo', false)}`,
    2: () => html`${barra()}<h1 class="secao">Número da camisa</h1>
      ${canvas('COSTAS_PARADO')}
      <label><span>Número</span><input type="number" name="numero" min="1" max="99" inputmode="numeric" value="${numero ?? ''}" placeholder="1 a 99" /></label>
      <p class="legenda">De 1 a 99. Cada número é de um Jogador só no Time.</p>
      ${erro ? html`<p class="erro">${erro}</p>` : ''}
      ${acoes('Próximo', true)}`,
    3: () => html`${barra()}<h1 class="secao">Apelido</h1>
      <p>O nome que aparece no jogo, nos Reels, na narração e no site. O @${j.username} continua aparecendo pequeno no site.</p>
      <label><span>Apelido</span><input type="text" name="apelido" maxlength="${APELIDO_MAX}" autocomplete="off" spellcheck="false" value="${apelido}" placeholder="Até ${APELIDO_MAX} letras" /></label>
      <p class="legenda">Até ${APELIDO_MAX} letras, sem palavrão e sem repetir o de outro Jogador. Pode deixar sem e usar o @.</p>
      ${erro ? html`<p class="erro">${erro}</p>` : ''}
      ${acoes('Próximo', true)}`,
    4: () => html`${barra()}<h1 class="secao">Confira</h1>
      ${canvas('FRENTE_COMEMORA')}
      <ul class="resumo">
        <li><span>Time e Posição</span><strong>${curto(j.time)} · ${NOME_DA_POSICAO[j.posicao]}</strong></li>
        <li><span>Camisa</span><strong>${numero ?? 'sem número'}</strong></li>
        <li><span>Apelido</span><strong>${apelido || `@${j.username}`}</strong></li>
        <li><span>Boneco</span><strong>${NOME_DO_BONECO[escolha.boneco as Boneco]} · ${NOME_DO_PENTEADO[escolha.penteado as Penteado]}</strong></li>
      </ul>
      <p class="legenda">Dá para mudar tudo depois no Meu Personagem.</p>
      ${erro ? html`<p class="erro">${erro}</p>` : ''}
      <p class="estado-bv" role="status" aria-live="polite"></p>
      <div class="acoes"><button type="button" class="botao largo" data-acao="salvar">Tudo certo!</button><button type="button" class="botao secundario largo" data-acao="voltar">Voltar</button></div>`,
  };

  const caixa = () => main.querySelector<HTMLElement>('.bv')!;
  const desenharBoneco = () => {
    for (const c of caixa().querySelectorAll<HTMLCanvasElement>('canvas[data-pose]')) {
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(sprite(c.dataset.pose as Pose, { ...base, ...escolha, ...(numero ? { numero } : {}) }) as CanvasImageSource, 0, 0, c.width, c.height);
    }
  };
  const ler2 = () => {
    const n = caixa().querySelector<HTMLInputElement>('input[name="numero"]');
    if (n) numero = n.value.trim() ? Number(n.value) : null;
    const a = caixa().querySelector<HTMLInputElement>('input[name="apelido"]');
    if (a) apelido = a.value.trim();
  };
  const mostrar = () => {
    main.innerHTML = html`<section class="placa bv meu-personagem" aria-live="polite">${telas[passo]!()}</section>`.s;
    caixa().addEventListener('click', (e) => void onClick(e));
    desenharBoneco();
    window.scrollTo(0, 0);
  };
  const conferirPasso = (): string => {
    if (passo === 2 && numero !== null) {
      if (!Number.isInteger(numero) || numero < 1 || numero > 99) return 'O número da camisa vai de 1 a 99.';
      if (usados.has(numero)) return `O ${numero} já é de outro Jogador da ${curto(j.time)}. Escolha outro.`;
    }
    if (passo === 3 && apelido) {
      const v = validarApelido(apelido);
      if (!v.ok) return v.erro;
      apelido = v.apelido;
    }
    return '';
  };

  async function onClick(e: MouseEvent) {
    const alvo = e.target as HTMLElement;
    const b = alvo.closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.dataset.pele || b.dataset.cabelo || b.dataset.penteado || b.dataset.boneco) {
      if (b.dataset.pele) escolha = { ...escolha, pele: b.dataset.pele };
      if (b.dataset.cabelo) escolha = { ...escolha, cabelo: b.dataset.cabelo };
      if (b.dataset.penteado) escolha = { ...escolha, penteado: b.dataset.penteado as Penteado };
      if (b.dataset.boneco) escolha = { ...escolha, boneco: b.dataset.boneco as Boneco };
      for (const x of caixa().querySelectorAll<HTMLButtonElement>('button[data-pele], button[data-cabelo], button[data-penteado], button[data-boneco]')) {
        const v = x.dataset.pele ?? x.dataset.cabelo ?? x.dataset.penteado ?? x.dataset.boneco;
        x.setAttribute('aria-pressed', String(v === escolha.pele || v === escolha.cabelo || v === escolha.penteado || v === escolha.boneco));
      }
      desenharBoneco();
      return;
    }
    const acao = b.dataset.acao;
    if (acao === 'depois') {
      marcar(j.id, 'DEPOIS');
      return sair(j.id);
    }
    ler2();
    if (acao === 'voltar') {
      erro = '';
      passo = Math.max(1, passo - 1);
      return mostrar();
    }
    if (acao === 'proximo') {
      erro = conferirPasso();
      if (!erro) passo++;
      return mostrar();
    }
    if (acao === 'salvar') {
      b.disabled = true;
      const estado = caixa().querySelector<HTMLElement>('.estado-bv')!;
      estado.textContent = 'Salvando...';
      const r = await fetch(`${BASE_API}perfil`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessao, visual: escolha, ...(numero !== null && numero !== j.numero ? { numero } : {}), ...(apelido !== (j.apelido ?? '') ? { apelido } : {}) }),
      })
        .then((x) => x.json() as Promise<{ ok?: boolean; erro?: string; pedido?: { resultado?: string; mensagem?: string } }>)
        .catch(() => null);
      const p = r?.pedido;
      if (!r?.ok || (p?.resultado && p.resultado !== 'SALVO')) {
        erro = p?.mensagem ?? r?.erro ?? 'Não deu para salvar agora. Tente de novo.';
        return mostrar();
      }
      // Salvo na hora ou na fila da Liga (confere em 1 ou 2 minutos): o site já mostra o novo.
      ajustarLocalmente(j.id, { visual: escolha, ...(numero !== null ? { numero } : {}), ...(apelido ? { apelido, apelidoTrocadoEm: new Date().toISOString() } : {}) });
      location.replace('#/dicas');
    }
  }
  mostrar();
}

/** #/dicas */
export const paginaDicas: Pagina = async (main) => {
  if (!contaAtiva()) return antesDaT5(main);
  const t = temporadaDoApp(await liga()) ?? 0;
  const dicas = dicasDaTemporada(t);
  const v = vinculo();
  main.innerHTML = html`<section class="placa bv meu-personagem">
    <h1 class="secao">Dicas da Liga <small>T${t}</small></h1>
    <p>Releia quando quiser em <strong>Mais → Dicas da Liga</strong>. Toda Temporada chegam dicas novas.</p>
    <ul class="dicas">${dicas.map((d) => html`<li class="${dicaNova(d, t) ? 'nova' : ''}"><b>${d.titulo}${dicaNova(d, t) ? html`<span class="selo-nova">NOVA</span>` : ''}</b><p>${d.texto}</p></li>`)}</ul>
    <p><button type="button" class="botao largo" data-acao="comecar">Começar</button></p>
  </section>`.s;
  gravar(CHAVE_DICAS_VISTAS, String(t));
  if (v) marcar(v.jogadorId, 'FEITO');
  main.querySelector('[data-acao="comecar"]')!.addEventListener('click', () => (v ? sair(v.jogadorId) : location.replace('#/')));
};
