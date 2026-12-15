/** Botões de visão do Ao Vivo e do Replay: TV ou Tática, e Seguir um Jogador. */
import { todosDaEscalacao } from '@liga/renderer';
import type { EscalacaoPublica, PartidaPublica } from '@liga/shared';
import type { Lado } from '@liga/sim';
import type { SituacaoDoSeguido } from './legendaDoLance.js';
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

export function controlesDaVisao(p: PartidaPublica, meu: string | null): Html {
  const lados = ['mandante', 'visitante'] as const;
  const eu = lados.flatMap((lado) => todosDaEscalacao(p.escalacoes![lado]).map((j, k) => ({ lado, k, j }))).find((x) => meu && x.j.jogadorId === meu);
  return html`<div class="visao">
    <div class="velocidades visoes" role="group" aria-label="Visão">
      <button type="button" data-visao="TV" aria-pressed="true">TV</button>
      <button type="button" data-visao="TATICA" aria-pressed="false">Tática</button>
    </div>
    ${eu ? html`<button type="button" class="botao seguir-meu" data-seguir="${eu.lado}:${eu.k}" data-nome="${chamado(eu.j)}" data-posicao="${eu.j.posicao}" aria-pressed="false">Seguir meu Jogador</button>` : ''}
    <button type="button" class="botao secundario" data-acao="escolher-seguido" aria-expanded="false">${eu ? 'Outro' : 'Seguir um Jogador'}</button>
  </div>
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
  for (const b of visoes)
    b.addEventListener('click', () => {
      tx.verComo(b.dataset.visao === 'TATICA' ? 'TATICA' : 'TV');
      for (const x of visoes) x.setAttribute('aria-pressed', String(x === b));
    });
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
