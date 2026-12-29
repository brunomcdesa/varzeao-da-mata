/** Site da Liga: roteamento por hash (funciona em qualquer hospedagem estática). */
import { ErroDeDados, jogadores, liga } from './dados.js';
import { inicio } from './paginas/inicio.js';
import { paginaComparar, paginaJogador, paginaJogadores } from './paginas/jogadores.js';
import { paginaJogos, paginaTabela, paginaTime, paginaTimes } from './paginas/liga.js';
import { paginaHistoria } from './paginas/historia.js';
import { paginaPartida } from './paginas/partida.js';
import { paginaCarreira } from './paginas/carreira.js';
import { paginaTemporada } from './paginas/temporada.js';
import { paginaAvisos } from './paginas/avisos.js';
import { paginaApoie } from './paginas/apoie.js';
import { paginaLoja } from './paginas/loja.js';
import { paginaMeuTime } from './paginas/meuTime.js';
import { mostrarCarteiraDoTopo } from './carteiraDoTopo.js';
import { contaDaLiga, onzeEmCampo, temMoedas } from '@liga/shared';
import { temporadaDoApp } from './instalacao.js';
import { definirOnzeNoSite } from './planoDoTime.js';
import { contaAtiva, contaGuardada, definirAposEntrar, definirContaNoSite, paginaConta, paginaEntrar } from './conta.js';
import { dicasNovasParaVer, faltamBoasVindas, irParaBoasVindas, paginaBoasVindas, paginaDicas } from './boasVindas.js';
import { adiantarEstadoDasEscolhas, carteiraDoVinculo, jogadorVinculado, painelGuardado, paginaVincular } from './meuPersonagem.js';
import type { Pagina } from './paginas/tipos.js';
import { html } from './ui.js';
import { prepararApp } from './appInstalavel.js';
import { renovarAvisos } from './avisosApp.js';
import { centralizarAbas, ligarAbas } from './abas.js';
import { atualizarNavegacaoApp, prepararNavegacaoApp } from './navegacaoApp.js';

const ROTAS: { padrao: RegExp; pagina: Pagina; secao: string; titulo: string }[] = [
  { padrao: /^\/?$/, pagina: inicio, secao: 'inicio', titulo: '' },
  { padrao: /^\/temporada$/, pagina: paginaTemporada, secao: 'temporada', titulo: 'Temporada' },
  { padrao: /^\/jogos(?:\/(liga|copa|amistosos|mundial|supercopa))?$/, pagina: paginaJogos, secao: 'jogos', titulo: 'Jogos' },
  { padrao: /^\/tabela$/, pagina: paginaTabela, secao: 'tabela', titulo: 'Tabela' },
  { padrao: /^\/times$/, pagina: paginaTimes, secao: 'times', titulo: 'Times' },
  { padrao: /^\/time\/([A-Za-z]{3})$/, pagina: paginaTime, secao: 'times', titulo: 'Time' },
  { padrao: /^\/jogadores$/, pagina: paginaJogadores, secao: 'jogadores', titulo: 'Jogadores' },
  { padrao: /^\/jogador\/(\d+)$/, pagina: paginaJogador, secao: 'jogadores', titulo: 'Jogador' },
  { padrao: /^\/carreira\/(\d+)$/, pagina: paginaCarreira, secao: 'jogadores', titulo: 'Carreira' },
  { padrao: /^\/comparar\/(\d+)\/(\d+)$/, pagina: paginaComparar, secao: 'jogadores', titulo: 'Comparar' },
  { padrao: /^\/partida\/(\d+)$/, pagina: paginaPartida, secao: 'jogos', titulo: 'Partida' },
  { padrao: /^\/historia$/, pagina: paginaHistoria, secao: 'historia', titulo: 'História' },
  { padrao: /^\/avisos$/, pagina: paginaAvisos, secao: 'avisos', titulo: 'Avisos de jogo' },
  { padrao: /^\/apoie$/, pagina: paginaApoie, secao: 'apoie', titulo: 'Apoie a Liga' },
  { padrao: /^\/loja$/, pagina: paginaLoja, secao: 'loja', titulo: 'Loja' },
  { padrao: /^\/meu-time$/, pagina: paginaMeuTime, secao: 'jogadores', titulo: 'Meu Time' },
  { padrao: /^\/entrar(?:\/([A-Za-z0-9_-]+))?(?:\?.*)?$/, pagina: paginaEntrar, secao: 'conta', titulo: 'Entrar na Liga' },
  { padrao: /^\/conta$/, pagina: paginaConta, secao: 'conta', titulo: 'Minha conta' },
  { padrao: /^\/boas-vindas$/, pagina: paginaBoasVindas, secao: 'conta', titulo: 'Boas-vindas' },
  { padrao: /^\/dicas(?:\?.*)?$/, pagina: paginaDicas, secao: 'conta', titulo: 'Dicas da Liga' },
  { padrao: /^\/vincular(?:\/([A-Za-z0-9_-]+))?$/, pagina: paginaVincular, secao: 'jogadores', titulo: 'Vincular' },
];

const main = document.getElementById('conteudo')!;
let limpar: (() => void) | void;
let versao = 0;

/** Os visuais escolhidos pelos donos chegam com jogadores.json: espera antes de desenhar bonecos. */
const aparenciasProntas = jogadores().catch(() => null);
/** As estrelas de Título dos escudos chegam com liga.json: espera antes de desenhar escudos. */
// Boas-vindas guiadas (ADR-0192): depois de entrar na Conta, a primeira vez de cada Jogador.
definirAposEntrar((jogadorId, volta) => (faltamBoasVindas(jogadorId) ? (irParaBoasVindas(volta), true) : false));
let temporadaDaConta = 0;
const estrelasProntas = liga()
  .then((l) => {
    // Conta da Liga (ADR-0190): só a partir da T5, já na Pré-temporada.
    temporadaDaConta = temporadaDoApp(l) ?? 0;
    definirContaNoSite(contaDaLiga(temporadaDaConta));
    if (contaAtiva()) document.querySelector('.menu')?.insertAdjacentHTML('beforeend', '<a href="#/conta" data-secao="conta">Conta</a>');
    return l;
  })
  .catch(() => null);

async function navegar(): Promise<void> {
  const caminho = decodeURIComponent(location.hash.replace(/^#/, ''));
  const rota = ROTAS.find((r) => r.padrao.test(caminho));
  limpar?.();
  limpar = undefined;
  const minha = ++versao;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('.menu a, .carteira-topo')) {
    if (rota && a.dataset.secao === rota.secao) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (!rota) {
    atualizarNavegacaoApp('inicio', caminho, '');
    main.innerHTML = html`<section class="placa vazio"><h1>Página não encontrada</h1><p><a href="#/">Voltar para a Rodada</a></p></section>`.s;
    return;
  }
  try {
    const params = caminho.match(rota.padrao)!.slice(1);
    await Promise.all([aparenciasProntas, estrelasProntas]);
    const fim = await rota.pagina(main, params);
    if (minha !== versao) fim?.();
    else limpar = fim;
    const h1 = main.querySelector('h1')?.textContent?.trim();
    document.title = rota.titulo ? `${h1 || rota.titulo} · Varzeão da Mata` : 'Varzeão da Mata';
    // Celular (ADR-0103): título curto na barra de cima; a tela de detalhe usa o nome da coisa.
    const nomeNaBarra = rota.titulo === 'Time' ? h1 : rota.titulo === 'Partida' && main.querySelectorAll('.tabua-time span').length === 2 ? [...main.querySelectorAll('.tabua-time span')].map((e) => e.textContent).join(' × ') : rota.titulo === 'Jogador' ? main.querySelector('h1')?.textContent?.trim().split(' (@')[0] : rota.titulo;
    atualizarNavegacaoApp(rota.secao, caminho, nomeNaBarra || rota.titulo);
    centralizarAbas(main);
  } catch (e) {
    console.error(e);
    const semDados = e instanceof ErroDeDados && e.status === 404;
    main.innerHTML = html`<section class="placa vazio"><h1>${semDados ? 'A Liga ainda não começou' : 'Não deu para carregar'}</h1>
      <p>${semDados ? 'Os dados aparecem aqui assim que a Temporada for criada.' : 'Confira a conexão e tente de novo.'}</p>
      <p><button type="button" class="botao" data-tentar>Tentar de novo</button></p></section>`.s;
    main.querySelector('[data-tentar]')?.addEventListener('click', () => void navegar());
  }
}

window.addEventListener('hashchange', () => {
  void navegar().then(() => {
    if (!location.hash.startsWith('#/jogos')) window.scrollTo(0, 0);
  });
});
document.addEventListener('submit', (e) => e.preventDefault());
ligarAbas(main);
// Meu Time (ADR-0123): para quem decide pelo Time; o Técnico não tem "Meu Jogador" (ele não joga).
prepararNavegacaoApp({ meuJogador: jogadorVinculado, conta: () => (contaAtiva() ? (contaGuardada() ? 'DENTRO' : 'FORA') : null), dicas: () => (contaAtiva() ? { nova: dicasNovasParaVer(temporadaDaConta) } : null), papel: () => {
  const p = painelGuardado()?.painel;
  return p?.papel === 'TECNICO' ? 'TECNICO' : p?.disponiveis !== undefined ? 'DECIDE' : null;
} });
// Quem tem Vínculo: a capitania começa a vir junto com os dados da página (ADR-0094).
adiantarEstadoDasEscolhas();
void navegar();
void prepararApp();
// Avisos (ADR-0042, ADR-0111): mantém o aparelho registrado na borda e ligado ao Vínculo.
void renovarAvisos().catch(() => undefined);

// Loja (ADR-0101): a sacola no canto do topo, a partir da T3; com Vínculo, o saldo junto.
void liga()
  .then(async (l) => {
    definirOnzeNoSite(onzeEmCampo(temporadaDoApp(l) ?? 0), temporadaDoApp(l) ?? 0);
    if (!temMoedas(temporadaDoApp(l) ?? 0)) return;
    mostrarCarteiraDoTopo(null);
    if (!jogadorVinculado()) return;
    const c = await carteiraDoVinculo();
    if (c) mostrarCarteiraDoTopo(c.saldo);
  })
  .catch(() => {});

// Rodapé: quando os dados foram gerados.
void liga()
  .then((l) => {
    const quando = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(l.atualizadoEm));
    document.getElementById('atualizado')!.textContent = `Temporada ${l.temporada?.numero ?? '–'} · dados de ${quando}. Liga fictícia: os Jogadores são seguidores e os jogos são simulados.`;
  })
  .catch(() => {});
