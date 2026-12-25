/** Botões de visão do Ao Vivo e do Replay: 2D ou 3D, TV ou Tática, e Seguir um Jogador. */
import { todosDaEscalacao } from '@liga/renderer';
import { PRIMEIRA_TEMPORADA_COM_MUNDIAL, ehRodadaDoMundial, type EscalacaoPublica, type LigaPublica, type PartidaPublica } from '@liga/shared';
import type { Lado } from '@liga/sim';
import type { SituacaoDoSeguido } from './legendaDoLance.js';
import { guardarPreferencia, prefere3d, temWebGL, type Recado } from './tela3d.js';
import type { TransmissaoComVisao } from './transmissao.js';
import { bonecoImg, curto, escudoImg, html, type Html } from './ui.js';

type Alguem = ReturnType<typeof todosDaEscalacao>[number];
const chamado = (j: Alguem) => j.apelido || (j.username ? `@${j.username}` : 'Base');

function fichas(e: EscalacaoPublica, lado: Lado): Html {
  return html`<div class="seguir-time" role="group" aria-label="${curto(e.time)}">
    <h3>${escudoImg(e.time, 1)} ${curto(e.time)}</h3>
    <div class="seguir-fichas">${todosDaEscalacao(e).map(
      (j, k) => html`<button type="button" data-seguir="${lado}:${k}" data-nome="${chamado(j)}" data-posicao="${j.posicao}" aria-pressed="false"><b>${j.numero ?? j.posicao}</b> ${chamado(j)}</button>`,
    )}</div>
  </div>`;
}

/** As escolhas de câmera (2D | 3D, TV | Tática e Seguir) estreiam no apito do primeiro jogo do Mundial da Mata que abre a T5, e ficam dali em diante (ADR-0219). */
export function camerasLiberadas(l: Pick<LigaPublica, 'temporada' | 'calendario'> | null, agora = Date.now()): boolean {
  if (!l?.temporada) return false;
  return l.temporada.numero > PRIMEIRA_TEMPORADA_COM_MUNDIAL || l.calendario.some((p) => ehRodadaDoMundial(p.rodada) && Date.parse(p.apito) <= agora);
}

export function controlesDaVisao(p: PartidaPublica, meu: string | null): Html {
  const lados = ['mandante', 'visitante'] as const;
  const eu = lados.flatMap((lado) => todosDaEscalacao(p.escalacoes![lado]).map((j, k) => ({ lado, k, j }))).find((x) => meu && x.j.jogadorId === meu);
  return html`<div class="visao">
    <div class="velocidades visoes" role="group" aria-label="Desenho" data-dimensoes hidden>
      <button type="button" data-dimensao="2D" aria-pressed="true">2D</button>
      <button type="button" data-dimensao="3D" aria-pressed="false">3D</button>
    </div>
    <div class="velocidades visoes" role="group" aria-label="Visão">
      <button type="button" data-visao="TV" aria-pressed="true">TV</button>
      <button type="button" data-visao="TATICA" aria-pressed="false">Tática</button>
    </div>
    ${eu ? html`<button type="button" class="botao seguir-meu" data-seguir="${eu.lado}:${eu.k}" data-nome="${chamado(eu.j)}" data-posicao="${eu.j.posicao}" aria-pressed="false">Seguir meu Jogador</button>` : ''}
    <button type="button" class="botao secundario" data-acao="escolher-seguido" aria-expanded="false">${eu ? 'Outro' : 'Seguir um Jogador'}</button>
  </div>
  <p class="recado-3d" role="status" data-recado-3d hidden></p>
  <div class="seguido placa" data-seguido hidden></div>
  <div class="seguir-lista placa" data-lista-seguir hidden>${lados.map((l) => fichas(p.escalacoes![l], l))}</div>
  <template data-bonecos>${lados.map((lado) => todosDaEscalacao(p.escalacoes![lado]).map((j, k) => html`<span data-boneco="${lado}:${k}">${bonecoImg(p.escalacoes![lado].time, j.posicao, j.username, 3)}</span>`))}</template>`;
}

const conta = (n: number, um: string, varios: string) => (n ? `${n} ${n === 1 ? um : varios}` : '');
export function resumoDoSeguido(s: SituacaoDoSeguido): string {
  const feitos = [conta(s.gols, 'gol', 'gols'), conta(s.assistencias, 'assistência', 'assistências'), conta(s.finalizacoes, 'finalização', 'finalizações'), conta(s.defesas, 'defesa', 'defesas'), conta(s.desarmes, 'desarme', 'desarmes')].filter(Boolean);
  const texto = feitos.length ? `Até aqui: ${feitos.join(' · ')}` : 'Ainda sem lances';
  return s.emCampo ? texto : `Fora de campo agora. ${texto}`;
}

export const RECADO_3D: Record<Recado, string> = {
  CARREGANDO: 'Abrindo o 3D…',
  PRONTO: '',
  FALHOU: 'O 3D não abriu neste aparelho. Voltamos ao 2D.',
  LENTO: 'O 3D ficou pesado neste aparelho. Voltamos ao 2D.',
};

/** A chave 2D | 3D. Quem nunca escolheu vê 2D; a escolha fica só neste aparelho. */
function ligarDimensao(raiz: HTMLElement, tx: TransmissaoComVisao, irParaTv: () => void): { usar3d: (sim: boolean) => void } {
  const grupo = raiz.querySelector<HTMLElement>('[data-dimensoes]');
  const recado = raiz.querySelector<HTMLElement>('[data-recado-3d]');
  if (!grupo || !recado || !temWebGL()) return { usar3d: () => {} };
  const botoes = [...grupo.querySelectorAll<HTMLButtonElement>('[data-dimensao]')];
  const marcar = (sim: boolean) => {
    for (const b of botoes) b.setAttribute('aria-pressed', String((b.dataset.dimensao === '3D') === sim));
  };
  const usar3d = (sim: boolean) => {
    marcar(sim);
    if (!sim) recado.hidden = true;
    tx.em3d(sim, (r) => {
      recado.textContent = RECADO_3D[r];
      recado.hidden = !RECADO_3D[r];
      if (r === 'LENTO') guardarPreferencia(false);
      if (r === 'LENTO' || r === 'FALHOU') marcar(false);
    });
  };
  for (const b of botoes)
    b.addEventListener('click', () => {
      guardarPreferencia(b.dataset.dimensao === '3D');
      if (b.dataset.dimensao === '3D') irParaTv();
      else usar3d(false);
    });
  grupo.hidden = false;
  if (prefere3d()) usar3d(true);
  return { usar3d };
}

export function ligarVisao(raiz: HTMLElement, tx: TransmissaoComVisao): void {
  const visoes = [...raiz.querySelectorAll<HTMLButtonElement>('[data-visao]')];
  const opcoes = [...raiz.querySelectorAll<HTMLButtonElement>('[data-seguir]')];
  const abrir = raiz.querySelector<HTMLButtonElement>('[data-acao="escolher-seguido"]');
  const lista = raiz.querySelector<HTMLElement>('[data-lista-seguir]');
  const cartao = raiz.querySelector<HTMLElement>('[data-seguido]');
  if (!abrir || !lista || !cartao) return;
  const mostrarLista = (sim: boolean) => {
    lista.hidden = !sim;
    abrir.setAttribute('aria-expanded', String(sim));
  };
  const { usar3d } = ligarDimensao(raiz, tx, () => verComo('TV'));
  function verComo(qual: 'TV' | 'TATICA'): void {
    tx.verComo(qual);
    for (const x of visoes) x.setAttribute('aria-pressed', String(x.dataset.visao === qual));
    // A Tática é só do 2D: a escolha do aparelho fica guardada para quando voltar à TV.
    usar3d(qual === 'TV' && prefere3d());
  }
  for (const b of visoes) b.addEventListener('click', () => verComo(b.dataset.visao === 'TATICA' ? 'TATICA' : 'TV'));
  abrir.addEventListener('click', () => mostrarLista(lista.hidden));
  const parar = () => {
    tx.seguir(null);
    cartao.hidden = true;
    for (const x of opcoes) x.setAttribute('aria-pressed', 'false');
  };
  tx.aoVivoDoSeguido((s) => {
    const el = cartao.querySelector('[data-resumo-seguido]');
    const texto = s ? resumoDoSeguido(s) : '';
    if (el && el.textContent !== texto) el.textContent = texto;
  });
  for (const b of opcoes)
    b.addEventListener('click', () => {
      const [lado, k] = b.dataset.seguir!.split(':') as [Lado, string];
      const boneco = raiz.querySelector<HTMLTemplateElement>('[data-bonecos]')?.content.querySelector(`[data-boneco="${b.dataset.seguir}"]`)?.innerHTML ?? '';
      cartao.innerHTML = `${boneco}${String(html`<div><strong>Seguindo ${b.dataset.nome} <small>${b.dataset.posicao}</small></strong><span data-resumo-seguido></span></div><button type="button" class="botao secundario" data-acao="parar-de-seguir">Parar</button>`)}`;
      cartao.hidden = false;
      cartao.querySelector('[data-acao="parar-de-seguir"]')!.addEventListener('click', parar);
      for (const x of opcoes) x.setAttribute('aria-pressed', String(x.dataset.seguir === b.dataset.seguir));
      mostrarLista(false);
      tx.seguir({ lado, ocupante: Number(k) });
      raiz.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    });
}
