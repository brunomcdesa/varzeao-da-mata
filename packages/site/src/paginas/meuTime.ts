/**
 * Meu Time (ADR-0123): a página de quem decide pelo Time (o Técnico, ou o Capitão sem Técnico).
 * Jogadores disponíveis para trazer, por OVR, com Convidar ou Troca casada na linha, e as
 * Contratações (vagas, Pedidos, Convites, Trocas casadas e Fila). Os dados vêm do painel do
 * Vínculo, pela borda.
 */
import { doTime, type Posicao } from '@liga/shared';
import { liga, tecnicos } from '../dados.js';
import { ligarAcoes } from '../ligarPainel.js';
import { jogadorVinculado, painelDoVinculo, painelGuardado } from '../meuPersonagem.js';
import { abaContratacoes, blocoDisponiveis, type PainelDoTime } from '../painelDoTime.js';
import { bonecoDoTecnicoImg, html } from '../ui.js';
import type { Pagina } from './tipos.js';

/** O filtro de Posição fica guardado nesta aba, para voltar do Card sem perder. */
let filtro: Posicao | '' = '';

export const paginaMeuTime: Pagina = async (main) => {
  const id = jogadorVinculado();
  if (!id) {
    main.innerHTML = html`<section class="placa vazio"><h1 class="secao">Meu Time</h1><p>Vincule o seu personagem para cuidar do Time por aqui.</p><p><a class="botao" href="#/vincular">Vincular</a></p></section>`.s;
    return;
  }
  const [l, tecs] = await Promise.all([liga(), tecnicos()]);
  const fechado = l.trocasFechadasAteASupercopa ? 'SUPERCOPA' : l.trocasFechadasNaCopa ? 'COPA' : null;
  let mostrado = '';
  const desenhar = (p: PainelDoTime | null) => {
    if (!main.isConnected) return;
    const chave = JSON.stringify(p) + filtro;
    if (chave === mostrado) return;
    mostrado = chave;
    if (!p || p.disponiveis === undefined) {
      main.innerHTML = html`<section class="placa vazio"><h1 class="secao">Meu Time</h1><p>Esta página é de quem decide pelo Time: o Técnico, ou o Capitão quando o Time não tem Técnico.</p><p><a class="botao" href="#/jogador/${id}">Abrir o meu Card</a></p></section>`.s;
      return;
    }
    const tecnico = p.papel === 'TECNICO' ? tecs.find((x) => x.id === id) : undefined;
    main.innerHTML = html`<article class="pagina-meu-time">
      <header class="placa cabeca-meu-time">
        ${tecnico ? bonecoDoTecnicoImg(p.time, tecnico.username, tecnico.itens, 4) : ''}
        <div>
          <h1 class="secao">Meu Time <small>${p.papel === 'TECNICO' ? 'Técnico' : 'Capitão'} ${doTime(p.time)}</small></h1>
          <p><a class="botao" href="#/time/${p.time}">Abrir o Time</a> <a class="botao secundario" href="#/jogador/${id}">Meu Card</a></p>
        </div>
      </header>
      <div data-disponiveis>${blocoDisponiveis(p, filtro, fechado)}</div>
      <div data-contratacoes>${abaContratacoes(p)}</div>
    </article>`.s;
    const recarregar = () => void painelDoVinculo(true).then((r) => desenhar(r?.painel ?? null));
    ligarAcoes(main.querySelector<HTMLElement>('.pagina-meu-time')!, recarregar);
    main.querySelector<HTMLSelectElement>('[data-filtro-disponiveis]')?.addEventListener('change', (e) => {
      filtro = (e.target as HTMLSelectElement).value as Posicao | '';
      desenhar(p);
    });
  };
  const guardado = painelGuardado();
  if (guardado?.jogadorId === id && guardado.painel) desenhar(guardado.painel);
  else main.innerHTML = html`<p class="placa vazio">Carregando o Time…</p>`.s;
  const r = await painelDoVinculo(true);
  desenhar(r?.painel ?? guardado?.painel ?? null);
};
