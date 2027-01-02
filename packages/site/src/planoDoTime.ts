/**
 * Plano do Capitão na página do Time (ADR-0086): quem tem Vínculo com um Jogador do Time vê a
 * Formação e a Postura que o Capitão escolheu para o próximo jogo. Os outros não veem: o
 * adversário não pode saber antes do Corte.
 */
import { CORTE_MINUTOS, DESCRICAO_DA_FORMACAO, DESCRICAO_DA_FORMACAO_T4, FORMACAO_PADRAO, FORMACAO_PADRAO_T4, FORMACOES, formacoesDoOnze, formacaoValeNaTemporada, formacaoPadraoDoOnze, nomeDaFormacaoT4, JOGADA_DA_FORMACAO_T4, JOGADA_DA_FORMACAO_T5, NOME_DA_JOGADA_T5, DESCRICAO_DA_JOGADA_T5, PRIMEIRA_TEMPORADA_COM_FORMACOES_NOVAS, POSTURAS, QUANTIDADE_DE_BATEDORES, ehFormacao, ehFormacaoT4, temTecnicoObrigatorio, type Formacao, type FormacaoT4, type Posicao, type Postura, type TimeId } from '@liga/shared';
import { desenhoDaFormacao } from './formacao.js';
import { contraO, quandoDoJogo } from './presenca.js';
import { curto, html } from './ui.js';

/** Capitania e Presença do próximo jogo do Time (borda, `escolha/estado`). */
export interface Capitania {
  eu: boolean;
  capitao: string | null;
  postura: string;
  formacao?: string;
  presenca?: boolean;
  jogo?: { apito: string; adversario: TimeId } | null;
  /** T3 (ADR-0091): Batedores escolhidos (ids, em ordem) e o Elenco para escolher. */
  batedores?: string[];
  elenco?: { id: string; nome: string; posicao: Posicao }[];
}

/**
 * A capitania guardada no navegador só vale enquanto o jogo dela ainda é o próximo, antes do
 * Corte (ADR-0094). Depois disso o próximo jogo é outro, e a página espera a borda.
 */
export function capitaniaAindaVale(c: Capitania | null | undefined, agora = Date.now()): c is Capitania {
  return Boolean(c?.jogo && Date.parse(c.jogo.apito) - CORTE_MINUTOS * 60_000 > agora);
}

/** A Temporada atual tem 11 em campo (T4 em diante)? O site liga isto ao carregar a Liga. */
let onzeNoSite = false;
let temporadaNoSite = 0;
/** `numero`: a Temporada (as 4 Formações novas valem da T5, ADR-0212); sem ele, conta como a T4. */
export const definirOnzeNoSite = (onze: boolean, numero?: number) => {
  onzeNoSite = onze;
  temporadaNoSite = numero ?? (onze ? 4 : 0);
};

/** Da T4 em diante, Postura e Formação são só do Técnico, na página do Time (ADR-0158). */
export const soOTecnicoDecide = () => temTecnicoObrigatorio(temporadaNoSite);

/** As Formações que o Técnico pode escolher: 10 de 11 da T5, as 6 de 11 na T4, as 4 de 7 até a T3. */
export const temporadaDoPainel = (): number => temporadaNoSite;
export const formacoesDaTemporada = (): readonly (Formacao | FormacaoT4)[] => (onzeNoSite ? formacoesDoOnze(temporadaNoSite) : FORMACOES);
/** O nome na tela: o 4-4-2 da T5 aparece como "4-4-2" (ADR-0212). */
export const nomeNaTela = (f: Formacao | FormacaoT4): string => (ehFormacaoT4(f) ? nomeDaFormacaoT4(f) : f);
/**
 * Nome, Jogada e linha de cada Formação. Da T5 em diante (ADR-0212) toda Formação tem Jogada; a
 * linha ganha o que ela faz, menos nas três que já a explicavam (Tabela, Ligação direta, Cobertura).
 */
export function descricaoDaFormacao(f: Formacao | FormacaoT4): { nome: string; jogada: string | null; linha: string } {
  if (!ehFormacaoT4(f)) return DESCRICAO_DA_FORMACAO[f];
  const d = DESCRICAO_DA_FORMACAO_T4[f];
  const j = onzeNoSite && temporadaNoSite >= PRIMEIRA_TEMPORADA_COM_FORMACOES_NOVAS ? JOGADA_DA_FORMACAO_T5[f] : null;
  if (!j) return d;
  return { ...d, jogada: NOME_DA_JOGADA_T5[j], linha: JOGADA_DA_FORMACAO_T4[f] ? d.linha : `${d.linha} ${DESCRICAO_DA_JOGADA_T5[j]}` };
}
/** A Formação guardada se valer na Temporada; senão a padrão (4-4-2 na T4, 2-2-2 antes). */
export function formacaoValendo(f: unknown): Formacao | FormacaoT4 {
  if (onzeNoSite) return formacaoValeNaTemporada(f, temporadaNoSite) ? f : formacaoPadraoDoOnze(temporadaNoSite);
  return ehFormacao(f) ? f : FORMACAO_PADRAO;
}

export const NOME_DA_POSTURA: Record<Postura, string> = { OFENSIVA: 'Ofensiva', EQUILIBRADA: 'Equilibrada', DEFENSIVA: 'Defensiva' };
export const DESCRICAO_DA_POSTURA: Record<Postura, string> = {
  OFENSIVA: 'O Time fica mais com a bola e ataca mais, mas sofre mais contra-ataques.',
  EQUILIBRADA: 'Sem mudar nada (é a Postura quando ninguém escolhe).',
  DEFENSIVA: 'O Time se fecha atrás e ataca menos, mas é mais difícil de furar.',
};

/** Batedores (ADR-0091): os nomes, em ordem, de quem o Capitão escolheu (só quem ainda está no Elenco). */
export function nomesDosBatedores(c: Capitania): string[] {
  return (c.batedores ?? []).flatMap((id) => c.elenco?.find((x) => x.id === id)?.nome ?? []);
}

const ORDEM_DA_LISTA: Posicao[] = ['ATA', 'MEI', 'ZAG', 'GOL'];
const SIGLA: Record<Posicao, string> = { ATA: 'ATA', PON: 'PON', MEI: 'MEI', VOL: 'VOL', LAT: 'LAT', ZAG: 'ZAG', GOL: 'GOL' };

/**
 * Os formulários do Capitão (ADRs 0020, 0044 e 0091): Postura, Formação e, a partir da T3,
 * Batedores. Os mesmos no painel do Jogador e na página do Time.
 */
export function formulariosDoCapitao(c: Capitania, time: string) {
  const atual: Postura = (POSTURAS as readonly string[]).includes(c.postura) ? (c.postura as Postura) : 'EQUILIBRADA';
  const formacao = formacaoValendo(c.formacao);
  const radio = (valor: Postura) =>
    html`<label class="opcao-t2"><input type="radio" name="valor" value="${valor}" ${valor === atual ? 'checked' : ''} /><span><strong>${NOME_DA_POSTURA[valor]}</strong><small>${DESCRICAO_DA_POSTURA[valor]}</small></span></label>`;
  const opcaoFormacao = (f: Formacao | FormacaoT4) => {
    const d = descricaoDaFormacao(f);
    return html`<label class="opcao-t2 opcao-formacao"><input type="radio" name="valor" value="${f}" ${f === formacao ? 'checked' : ''} />${desenhoDaFormacao(f)}<span><strong>${d.nome}${d.jogada ? html` <em class="jogada-formacao">${d.jogada}</em>` : ''}</strong><small>${d.linha}</small></span></label>`;
  };
  return html`<form class="escolha-t2" data-tipo="POSTURA">
      <p><strong>Você é o Capitão do ${time}</strong> no próximo jogo. Escolha como o Time joga; dá para mudar até o Corte.</p>
      <fieldset class="opcoes-t2">${POSTURAS.map(radio)}</fieldset>
      <p><button type="submit" class="botao">Escolher a Postura</button></p>
      <p class="estado-escolha" role="status" aria-live="polite"></p>
    </form>
    <form class="escolha-t2" data-tipo="FORMACAO">
      <p><strong>Formação</strong>: quantos jogam atrás, no meio e na frente. Quem ficar fora porque a Formação cortou a vaga passa na frente no jogo seguinte. Faltando gente numa Posição, alguém de outra joga fora de posição.</p>
      <fieldset class="opcoes-t2 formacoes">${formacoesDaTemporada().map(opcaoFormacao)}</fieldset>
      <p><button type="submit" class="botao">Escolher a Formação</button></p>
      <p class="estado-escolha" role="status" aria-live="polite"></p>
    </form>
    ${formularioDosBatedores(c)}`;
}

/**
 * A capitania no painel do Jogador. Da T4 em diante (ADR-0158) o Capitão só escolhe ali os
 * Batedores; até a T3, também a Postura e a Formação. Os outros só veem.
 */
export function capitaniaNoPainel(c: Capitania, time: TimeId) {
  const soTecnico = soOTecnicoDecide();
  if (c.eu && !soTecnico) return formulariosDoCapitao(c, curto(time));
  if (c.eu) {
    return html`<p><strong>Você é o Capitão do ${curto(time)}</strong> no próximo jogo. Aqui você escolhe os Batedores; escanteio, Marcação, Grito e Chamada ficam na <a href="#/time/${time}">página do Time</a>. Postura e Formação são só do Técnico.</p>
    ${formularioDosBatedores(c)}`;
  }
  const { postura, formacao } = planoDaCapitania(c);
  const agora = html`${NOME_DA_POSTURA[postura]}, no ${nomeNaTela(formacao)}`;
  // T3 (ADR-0091): quem é do Time também vê os Batedores.
  const batedores = c.elenco ? nomesDosBatedores(c) : null;
  const quem = c.capitao ? html`Capitão do ${curto(time)} no próximo jogo: <strong>@${c.capitao}</strong>. ` : '';
  const plano = soTecnico
    ? html`${quem}Postura e Formação: ${agora} (só o Técnico escolhe).`
    : c.capitao
      ? html`${quem}Só ele escolhe a Postura e a Formação (agora: ${agora}).`
      : html`Postura e Formação do ${curto(time)} no próximo jogo: ${agora}.`;
  return html`<p class="legenda capitania">${plano}${batedores ? html` Batedores: ${batedores.length ? batedores.join(', ') : 'ordem automática'}.` : ''}</p>`;
}

/** Batedores (ADR-0091): cinco listas em ordem; vazio é a ordem automática dali em diante. */
function formularioDosBatedores(c: Capitania) {
  if (!c.elenco) return html``;
  const elenco = [...c.elenco].sort((a, b) => ORDEM_DA_LISTA.indexOf(a.posicao) - ORDEM_DA_LISTA.indexOf(b.posicao) || a.nome.localeCompare(b.nome));
  const escolhidos = c.batedores ?? [];
  const lista = (k: number) =>
    html`<label class="batedor"><span>${k + 1}º</span><select name="batedor">
      <option value="">Automático</option>
      ${elenco.map((x) => html`<option value="${x.id}" ${escolhidos[k] === x.id ? 'selected' : ''}>${x.nome} (${SIGLA[x.posicao]})</option>`)}
    </select></label>`;
  return html`<form class="escolha-t2" data-tipo="BATEDORES">
    <p><strong>Batedores</strong>: quem bate os pênaltis na disputa, em ordem. Se alguém não estiver em campo, bate o próximo. Depois dos escolhidos, vale a ordem automática (atacantes, meias, zagueiros e goleiro).</p>
    <fieldset class="lista-batedores">${Array.from({ length: QUANTIDADE_DE_BATEDORES }, (_, k) => lista(k))}</fieldset>
    <p><button type="submit" class="botao">Salvar Batedores</button></p>
    <p class="estado-escolha" role="status" aria-live="polite"></p>
  </form>`;
}

/** O valor de um formulário do Capitão: os Batedores são uma lista (sem vazios nem repetidos). */
export function valorDoFormulario(form: HTMLFormElement): string | string[] | null {
  const dados = new FormData(form);
  if (form.dataset.tipo === 'BATEDORES') return [...new Set(dados.getAll('batedor').map(String).filter(Boolean))];
  const v = dados.get('valor');
  return v ? String(v) : null;
}

/** Postura e Formação valendo (sem escolha do Capitão: Equilibrada no 2-2-2). */
export function planoDaCapitania(c: Capitania): { postura: Postura; formacao: Formacao | FormacaoT4 } {
  return {
    postura: (POSTURAS as readonly string[]).includes(c.postura) ? (c.postura as Postura) : 'EQUILIBRADA',
    formacao: formacaoValendo(c.formacao),
  };
}

/** O bloco do plano, para quem é do Time. `jogadorId`: o link do painel, quando é o Capitão. */
export function blocoDoPlano(c: Capitania, jogadorId: string, agora = new Date(), time = 'Time') {
  const { postura, formacao } = planoDaCapitania(c);
  const batedores = nomesDosBatedores(c);
  const d = descricaoDaFormacao(formacao);
  const jogo = c.jogo ? `${quandoDoJogo(c.jogo.apito, agora)}, ${contraO(c.jogo.adversario)}` : null;
  const capitao = c.eu
    ? html`<strong>Você</strong> é o Capitão: mude aqui embaixo ou <a href="#/jogador/${jogadorId}">no seu painel</a>, até o Corte.`
    : c.capitao
      ? html`Escolha do Capitão <strong>@${c.capitao}</strong>; dá para mudar até o Corte.`
      : html`Ainda sem Capitão: vale o padrão até alguém escolher.`;
  return html`<section class="plano-do-capitao placa" aria-labelledby="titulo-plano">
    <h2 id="titulo-plano" class="secao">Plano do Capitão <small>só quem é do Time vê</small></h2>
    <div class="plano-corpo">
      ${desenhoDaFormacao(formacao)}
      <div>
        ${jogo ? html`<p class="plano-jogo">Próximo jogo: ${jogo}</p>` : ''}
        <p class="plano-escolha"><span>Formação <strong>${d.nome}</strong>${d.jogada ? html` <em class="jogada-formacao">${d.jogada}</em>` : ''}</span><span>Postura <strong>${NOME_DA_POSTURA[postura]}</strong></span></p>
        ${c.elenco ? html`<p class="plano-batedores">Batedores <strong>${batedores.length ? batedores.map((n, k) => `${k + 1}.\u00a0${n}`).join(' · ') : 'ordem automática'}</strong></p>` : ''}
        <p class="legenda">${capitao}</p>
      </div>
    </div>
    ${c.eu ? html`<details class="dobra escolhas-no-time" data-dobra="capitao-no-time"><summary>Mudar o plano <small>Postura, Formação${c.elenco ? ' e Batedores' : ''}</small></summary>${formulariosDoCapitao(c, time)}</details>` : ''}
  </section>`;
}
