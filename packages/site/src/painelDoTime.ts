/**
 * Técnico e Interesse no site (ADRs 0111 e 0112), como nas prévias aprovadas: o Plano do Time
 * (quem decide, Formação, Postura, titulares fixados, a Sugestão do Capitão e a dobra "Do
 * Capitão"), a aba Contratações (vagas, Pedidos, Convites, Trocas casadas e Fila), "Jogar no
 * Time" para quem é de outro Time e o Convite recebido no painel do Jogador.
 *
 * Os dados vêm da borda (`escolha/estado`) só para quem tem Vínculo; cada botão manda uma
 * escolha (`/escolha`) e a regra fica no worker.
 */
import { PRESSOES, type Pressao, ESTREIA_NA, FALA_DO_TIME, FIXADOS_T4, GRITOS_DA_TEMPORADA, POSTURAS, doTime, gritoDoTime, ehFormacao, ehFormacaoT4, VAGAS_DA_FORMACAO_T4, VAGAS_FLEXIVEIS_T5, temVagaFlexivel, type EstreiaDoNovato, type Formacao, type FormacaoT4, type JogadorPublico, type PartidaPublica, type Posicao, type Postura, type TimeId } from '@liga/shared';
import { desenhoDaFormacao } from './formacao.js';
import { NOME_DA_POSTURA, descricaoDaFormacao, formacaoValendo, formacoesDaTemporada, nomeNaTela, temporadaDoPainel } from './planoDoTime.js';
import { contraO, quandoDoJogo } from './presenca.js';
import { curto, escudoImg, html, NOME_DA_POSICAO, POSICOES_DO_ONZE_EM_ORDEM, pluralDaPosicao, type Html } from './ui.js';

export interface PessoaNoPainel {
  id: string;
  nome: string;
  posicao: Posicao;
  ovr: number;
  time?: TimeId;
  vinculo?: boolean;
  /** Partidas Fora (ADR-0043): jogos seguidos do Time sem atuar. Ausente em resposta antiga guardada. */
  fora?: number;
}

export interface PainelDoTime {
  papel: 'TECNICO' | 'CAPITAO' | 'JOGADOR';
  /** Da T4 em diante (ADR-0158): só o Técnico decide o plano. Ausente até a T3. */
  tecnicoObrigatorio?: boolean;
  time: TimeId;
  tecnico: { username: string; apelido: string | null } | null;
  capitao: string | null;
  jogo: { apito: string; adversario: TimeId } | null;
  plano: {
    postura: Postura;
    /** T5 (ADR-0208): só existe quando a Pressão vale. */
    pressao?: Pressao;
    formacao: Formacao | FormacaoT4;
    fixados: string[];
    /** Fixados no jogo anterior (ADR-0111): neste jogo, só pela Presença. */
    descanso?: string[];
    /** Quem chegou depois do limite da Copa ou do Mata-mata: não joga este jogo, e onde estreia. */
    novatos?: string[];
    estreia?: EstreiaDoNovato;
    /** Quem confirmou Presença neste jogo, na ordem (ADR-0216). Ausente em resposta antiga guardada. */
    confirmados?: string[];
    /** Como a Escalação sairia se o Corte fosse agora (ADR-0216). */
    provavel?: { titulares: { posicao: Posicao; jogadorId: string | null; ovr: number }[]; banco: string[] } | null;
    escanteio: string[];
    marcacao: { marcador: string; alvo: string } | null;
    sugestao: { postura?: Postura; formacao?: Formacao | FormacaoT4; fixados?: string[] } | null;
  } | null;
  elenco: PessoaNoPainel[];
  adversarios?: PessoaNoPainel[];
  vagas: Record<Posicao, { ocupadas: number; limite: number; fila: number }>;
  pedidos?: { id: number; jogador: PessoaNoPainel & { de: TimeId }; prazo: string; peloPrazo: boolean }[];
  convites?: { id: number; jogador: PessoaNoPainel; expira: string; semAceite?: true }[];
  /** A trava (ADR-0124): Convites de outros Times para quem é deste e não tem Vínculo. */
  saidas?: { id: number; jogador: PessoaNoPainel; para: TimeId; expira: string }[];
  trocas?: { id: number; a: PessoaNoPainel; b: PessoaNoPainel; aceiteA: boolean; aceiteB: boolean; timeA: boolean | null; timeB: boolean | null; expira: string; euDecido: boolean }[];
  fila?: { posicao: Posicao; lista: { username: string; time: TimeId | null; ovr: number | null }[] }[];
  /** Só para quem decide (ADR-0123): quem dá para trazer agora, por OVR. */
  disponiveis?: (PessoaNoPainel & { time: TimeId })[];
  /** Só para quem decide: quem dos outros Times tem Vínculo. */
  vinculadosDeFora?: string[];
  grito?: number | null;
}

export interface MercadoDoJogador {
  convites: { id: number; time: TimeId; autor: string; posicao: Posicao; expira: string }[];
  trocas: { id: number; comQuem: PessoaNoPainel; aceitei: boolean; outroAceitou: boolean; expira: string }[];
  pedido: { para: TimeId; posicao: Posicao; prazo: string } | null;
  fila: { time: TimeId; posicao: Posicao; vez: number } | null;
  serTecnico: TimeId | null;
}

/** As Posições do painel: as que o Time tem vaga (4 até a T3, 7 com 11 em campo). */
const ordemDe = (vagas: Partial<Record<Posicao, unknown>>): Posicao[] => POSICOES_DO_ONZE_EM_ORDEM.filter((p) => vagas[p] !== undefined && (typeof vagas[p] !== 'number' || (vagas[p] as number) > 0));
/** Por que este Jogador não pode ser fixado agora (null = pode). */
const travaDoFixado = (pl: NonNullable<PainelDoTime['plano']>, id: string): string | null =>
  pl.novatos?.includes(id)
    ? ESTREIA_NA[pl.estreia ?? 'TEMPORADA']
    : pl.descanso?.includes(id) ? 'fixado no jogo anterior' : null;
/** " · 2 jogos sem atuar": ajuda o Técnico a ver quem está parado (quem jogou o último não leva nada). */
const semAtuar = (x: PessoaNoPainel): string => (x.fora ? ` · ${x.fora} ${x.fora === 1 ? 'jogo' : 'jogos'} sem atuar` : '');
/** "Vagas na 4-3-3: 1 goleiro, 2 zagueiros…": fixar além disso deixa alguém no Banco. */
function vagasDaFormacao(f: Formacao | FormacaoT4): Html | '' {
  if (!ehFormacaoT4(f)) return '';
  const vagas = POSICOES_DO_ONZE_EM_ORDEM.map((p) => [p, VAGAS_DA_FORMACAO_T4[f][p]] as const).filter(([, n]) => n > 0);
  return html`<p class="legenda">Vagas na ${nomeNaTela(f)}: ${vagas.map(([p, n]) => `${n} ${(n === 1 ? NOME_DA_POSICAO[p] : pluralDaPosicao(p)).toLowerCase()}`).join(', ')}.${temVagaFlexivel(temporadaDoPainel()) ? vagasQueTrocam(f) : ''}</p>`;
}
/** " Faltando meia, entra volante (até 1)…": as vagas flexíveis da Formação (ADR-0243). */
function vagasQueTrocam(f: FormacaoT4): string {
  const trocas = (VAGAS_FLEXIVEIS_T5[f] ?? []).map((v) => `faltando ${NOME_DA_POSICAO[v.vaga].toLowerCase()}, entra ${NOME_DA_POSICAO[v.aceita].toLowerCase()} (até ${v.maximo})`);
  return trocas.length ? ` Na própria Posição: ${trocas.join('; ')}.` : '';
}
/** Quantos titulares dá para fixar: 5 com 11 em campo (ADR-0148), 3 até a T3. */
const maximoDeFixados = (p: PainelDoTime): number => (p.vagas.LAT !== undefined ? FIXADOS_T4 : 3);
/** "o Tatu" / "a Onça" e "no Tatu" / "na Onça". */
const oTime = (t: TimeId) => `${FALA_DO_TIME[t].artigo} ${FALA_DO_TIME[t].curto}`;
const noTime = (t: TimeId) => `${FALA_DO_TIME[t].artigo === 'a' ? 'na' : 'no'} ${FALA_DO_TIME[t].curto}`;
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "em 18h", "em 40 min". */
export function faltaPara(iso: string, agora = Date.now()): string {
  const min = Math.max(0, Math.round((Date.parse(iso) - agora) / 60_000));
  return min >= 60 ? `${Math.round(min / 60)}h` : `${min} min`;
}

const nomeDoTecnico = (p: PainelDoTime) => (p.tecnico ? (p.tecnico.apelido ?? `@${p.tecnico.username}`) : null);
const nomeDe = (p: PainelDoTime, id: string) => p.elenco.find((x) => x.id === id)?.nome ?? p.adversarios?.find((x) => x.id === id)?.nome ?? '?';
const estado = () => html`<p class="estado-escolha" role="status" aria-live="polite"></p>`;

/** "✓ Confirmou" ao lado do nome, para ninguém gastar um fixado com quem já confirmou (ADR-0216). */
const jaConfirmou = (pl: NonNullable<PainelDoTime['plano']>, id: string): Html =>
  html`<em class="ja-confirmou" data-confirmou="${id}" ${pl.confirmados?.includes(id) ? '' : 'hidden'}>✓ Confirmou</em>`;

/** Onde quem confirmou está na escalação provável: em campo, no Banco ou fora deste jogo. */
export function situacaoNoJogo(p: PainelDoTime, id: string): 'JOGA' | 'BANCO' | 'FORA' | null {
  const prov = p.plano?.provavel;
  if (!prov) return null;
  return prov.titulares.some((x) => x.jogadorId === id) ? 'JOGA' : prov.banco.includes(id) ? 'BANCO' : 'FORA';
}
const NOME_DA_SITUACAO = { JOGA: 'Vai jogar', BANCO: 'Banco', FORA: 'Fora deste jogo' } as const;

/** Quem confirmou Presença no próximo jogo e quem falta (ADR-0216), por Posição. */
export function blocoDasPresencas(p: PainelDoTime): Html {
  const ids = p.plano?.confirmados;
  if (!ids) return html``;
  const ordem = ordemDe(p.vagas);
  const porPosicao = (xs: PessoaNoPainel[]) => [...xs].sort((a, b) => ordem.indexOf(a.posicao) - ordem.indexOf(b.posicao));
  const sim = porPosicao(p.elenco.filter((x) => ids.includes(x.id)));
  const nao = porPosicao(p.elenco.filter((x) => !ids.includes(x.id)));
  return html`<h3>Presença <small>${sim.length} de ${p.elenco.length} ${sim.length === 1 ? 'confirmou' : 'confirmaram'}</small></h3>
    ${sim.length
      ? html`<ul class="lista-presencas">${sim.map((x) => {
          const s = situacaoNoJogo(p, x.id);
          return html`<li><span class="visto" aria-hidden="true">✓</span><span class="quem"><strong>${x.nome}</strong><small>${NOME_DA_POSICAO[x.posicao]}</small></span>${s ? html`<span class="situacao ${s.toLowerCase()}">${NOME_DA_SITUACAO[s]}</span>` : ''}</li>`;
        })}</ul>`
      : html`<p class="legenda">Ninguém confirmou ainda. Confirma no site ou comentando CONFIRMO.</p>`}
    ${sim.length ? html`<p class="legenda">Quem confirma passa na frente no rodízio, mas pode ficar no Banco se a Posição lotar.</p>` : ''}
    ${nao.length ? html`<p class="sem-presenca"><strong>Falta confirmar:</strong> ${nao.map((x) => x.nome).join(', ')}</p>` : ''}`;
}

/** Presença nova sem redesenhar a placa: o Técnico pode estar com um formulário aberto pela metade. */
export function atualizarPresencas(raiz: ParentNode, p: PainelDoTime): void {
  const bloco = raiz.querySelector<HTMLElement>('[data-presencas]');
  if (bloco) bloco.innerHTML = blocoDasPresencas(p).s;
  for (const x of raiz.querySelectorAll<HTMLElement>('[data-confirmou]')) x.hidden = !p.plano?.confirmados?.includes(x.dataset.confirmou ?? '');
}

/** Plano do Time (a placa da aba Escalação). */
export function blocoDoPlanoT3(p: PainelDoTime, agora = new Date()): Html {
  if (!p.tecnicoObrigatorio) return blocoDoPlanoLegado(p, agora);
  const pl = p.plano;
  const quemDecide =
    p.papel === 'TECNICO'
      ? html`<span class="cargo">Técnico</span><p><strong>Você</strong> decide${p.jogo ? html` · ${quandoDoJogo(p.jogo.apito, agora)}, ${contraO(p.jogo.adversario)}` : ''}</p>`
      : p.tecnico
        ? html`<span class="cargo">Técnico</span><p><strong>${nomeDoTecnico(p)}</strong> decide${p.jogo ? html` · ${quandoDoJogo(p.jogo.apito, agora)}, ${contraO(p.jogo.adversario)}` : ''}</p>`
        : html`<span class="cargo">Sem Técnico</span><p>O Time joga no padrão${p.jogo ? html` · ${quandoDoJogo(p.jogo.apito, agora)}, ${contraO(p.jogo.adversario)}` : ''}</p>`;
  if (!pl) {
    return html`<section class="plano-do-capitao placa"><h2 class="secao">Plano do Time <small>só quem é do Time vê</small></h2>
      <div class="quem-decide enxuto">${quemDecide}</div><p class="legenda">Sem jogo do Time aberto para escolher agora.</p></section>`;
  }
  const d = descricaoDaFormacao(formacaoValendo(pl.formacao));
  const decide = p.papel === 'TECNICO';
  return html`<section class="plano-do-capitao placa" aria-labelledby="titulo-plano">
    <h2 id="titulo-plano" class="secao">Plano do Time <small>só quem é do Time vê</small></h2>
    <div class="quem-decide enxuto">${quemDecide}</div>
    <div class="plano-corpo">
      ${desenhoDaFormacao(formacaoValendo(pl.formacao))}
      <div><p class="plano-escolha"><span>Formação <strong>${d.nome}</strong>${d.jogada ? html` <em class="jogada-formacao">${d.jogada}</em>` : ''}</span><span>Postura <strong>${NOME_DA_POSTURA[pl.postura]}</strong></span>${decide && pl.pressao ? html`<span>Pressão <strong>${NOME_DA_PRESSAO[pl.pressao]}</strong></span>` : ''}</p></div>
    </div>
    <div class="fixados-do-plano"><span>Titulares fixados</span>${
      pl.fixados.length ? html`<span class="fixados">${pl.fixados.map((id) => html`<span class="fixado">${nomeDe(p, id)}</span>`)}</span>` : html`<span class="legenda">Nenhum: todos pelo rodízio.</span>`
    }</div>
    <div class="presencas-do-plano" data-presencas>${blocoDasPresencas(p)}</div>
    ${decide ? bonusTatico() : ''}
    ${decide ? formulariosDoPlano(p) : html`<p class="legenda">${p.tecnico ? 'Só o Técnico muda o plano. Sem decisão dele até o Corte, o Time joga no padrão.' : 'Um Técnico decide Postura, Formação e fixados, e é o único que ganha o Bônus tático. Para ter um, peça o Vínculo de Técnico.'}</p>`}
    ${blocoDoCapitao(p)}
  </section>`;
}

/** Até a T3 o Capitão decide sem Técnico (comportamento antigo; ADR-0158 só vale da T4). */
/** Plano do Time (a placa da aba Escalação). */
function blocoDoPlanoLegado(p: PainelDoTime, agora = new Date()): Html {
  const pl = p.plano;
  const quemDecide =
    p.papel === 'TECNICO'
      ? html`<span class="cargo">Técnico</span><p><strong>Você</strong> decide${p.jogo ? html` · ${quandoDoJogo(p.jogo.apito, agora)}, ${contraO(p.jogo.adversario)}` : ''}</p>`
      : p.tecnico
        ? html`<span class="cargo">Técnico</span><p><strong>${nomeDoTecnico(p)}</strong> decide${p.jogo ? html` · ${quandoDoJogo(p.jogo.apito, agora)}, ${contraO(p.jogo.adversario)}` : ''}</p>`
        : html`<span class="cargo">Capitão</span><p><strong>${p.papel === 'CAPITAO' ? 'Você' : p.capitao ? `@${p.capitao}` : 'Ninguém ainda'}</strong> decide${p.jogo ? html` · ${quandoDoJogo(p.jogo.apito, agora)}, ${contraO(p.jogo.adversario)}` : ''}</p>`;
  if (!pl) {
    return html`<section class="plano-do-capitao placa"><h2 class="secao">Plano do Time <small>só quem é do Time vê</small></h2>
      <div class="quem-decide enxuto">${quemDecide}</div><p class="legenda">Sem jogo do Time aberto para escolher agora.</p></section>`;
  }
  const d = descricaoDaFormacao(formacaoValendo(pl.formacao));
  const sug = pl.sugestao;
  const temSugestao = sug && (sug.postura || sug.formacao || sug.fixados?.length);
  const decide = p.papel === 'TECNICO' || (p.papel === 'CAPITAO' && !p.tecnico);
  const sugere = p.papel === 'CAPITAO' && !!p.tecnico;
  return html`<section class="plano-do-capitao placa" aria-labelledby="titulo-plano">
    <h2 id="titulo-plano" class="secao">Plano do Time <small>só quem é do Time vê</small></h2>
    <div class="quem-decide enxuto">${quemDecide}</div>
    <div class="plano-corpo">
      ${desenhoDaFormacao(formacaoValendo(pl.formacao))}
      <div><p class="plano-escolha"><span>Formação <strong>${d.nome}</strong>${d.jogada ? html` <em class="jogada-formacao">${d.jogada}</em>` : ''}</span><span>Postura <strong>${NOME_DA_POSTURA[pl.postura]}</strong></span></p></div>
    </div>
    <div class="fixados-do-plano"><span>Titulares fixados</span>${
      pl.fixados.length ? html`<span class="fixados">${pl.fixados.map((id) => html`<span class="fixado">${nomeDe(p, id)}</span>`)}</span>` : html`<span class="legenda">Nenhum: todos pelo rodízio.</span>`
    }</div>
    <div class="presencas-do-plano" data-presencas>${blocoDasPresencas(p)}</div>
    ${temSugestao && p.papel === 'TECNICO'
      ? html`<div class="sugestao-do-capitao enxuta"><p><strong>Capitão sugere:</strong> ${[sug!.formacao, sug!.postura ? NOME_DA_POSTURA[sug!.postura] : null, sug!.fixados?.length ? `fixar ${sug!.fixados.map((id) => nomeDe(p, id)).join(', ')}` : null].filter(Boolean).join(', ')}</p></div>`
      : ''}
    ${decide || sugere ? formulariosLegado(p, sugere) : ''}
    ${blocoDoCapitao(p)}
  </section>`;
}

/** Formação, Postura e titulares fixados (o Capitão com Técnico só sugere). */
function formulariosLegado(p: PainelDoTime, sugere: boolean): Html {
  const pl = p.plano!;
  const base = sugere ? pl.sugestao ?? {} : pl;
  const formacao = formacaoValendo(base.formacao ?? pl.formacao);
  const postura = base.postura ?? pl.postura;
  const fixados = new Set(base.fixados ?? (sugere ? [] : pl.fixados));
  const eu = sugere ? 'Sugerir' : 'Salvar';
  return html`<details class="dobra escolhas-no-time" data-dobra="plano-t3"><summary>${sugere ? 'Sugerir ao Técnico' : 'Mudar o plano'} <small>Formação, Postura${pl.pressao ? ', Pressão' : ''} e titulares</small></summary>
    <form class="escolha-t2" data-tipo="FORMACAO">
      <fieldset class="opcoes-t2 formacoes">${formacoesDaTemporada().map((f) => {
        const x = descricaoDaFormacao(f);
        return html`<label class="opcao-t2 opcao-formacao"><input type="radio" name="valor" value="${f}" ${f === formacao ? 'checked' : ''} />${desenhoDaFormacao(f)}<span><strong>${x.nome}${x.jogada ? html` <em class="jogada-formacao">${x.jogada}</em>` : ''}</strong><small>${x.linha}</small></span></label>`;
      })}</fieldset>
      <p><button type="submit" class="botao">${eu} a Formação</button></p>${estado()}
    </form>
    <form class="escolha-t2" data-tipo="POSTURA">
      <fieldset class="opcoes-t2">${POSTURAS.map((x) => html`<label class="opcao-t2"><input type="radio" name="valor" value="${x}" ${x === postura ? 'checked' : ''} /><span><strong>${NOME_DA_POSTURA[x]}</strong></span></label>`)}</fieldset>
      <p><button type="submit" class="botao">${eu} a Postura</button></p>${estado()}
    </form>
    <form class="escolha-t2" data-tipo="FIXADOS" data-maximo="${maximoDeFixados(p)}">
      <p><strong>Titulares fixados</strong>: até ${maximoDeFixados(p)} que entram mesmo sem Presença. Quem foi fixado no jogo anterior descansa neste: joga só pela Presença.${sugere ? ' O Capitão não sugere a si mesmo.' : ''}</p>
      <fieldset class="opcoes-t2">${ordemDe(p.vagas).flatMap((pos) =>
        p.elenco.filter((x) => x.posicao === pos).map((x) => {
          const trava = travaDoFixado(pl, x.id);
          return html`<label class="opcao-t2${trava ? ' descansa' : ''}"><input type="checkbox" name="valor" value="${x.id}" ${fixados.has(x.id) && !trava ? 'checked' : ''} ${trava ? 'disabled' : ''} /><span><strong>${x.nome}</strong><small>${NOME_DA_POSICAO[pos]} · OVR ${x.ovr}${semAtuar(x)}${trava ? ` · ${trava}` : ''}</small>${jaConfirmou(pl, x.id)}</span></label>`;
        }),
      )}</fieldset>
      <p><button type="submit" class="botao">${eu} os titulares</button></p>${estado()}
    </form>
  </details>`;
}

/** O ciclo das Posturas e o Bônus tático (ADR-0158): só o Técnico vê, porque só ele ganha. */
function bonusTatico(): Html {
  return html`<div class="bonus-tatico">
    <p><strong>Bônus tático</strong></p>
    <p class="ciclo-de-posturas">${POSTURAS.map((x, k) => html`<span class="chip-postura">${NOME_DA_POSTURA[x]}</span>${k < POSTURAS.length - 1 ? html` <em>vence</em> ` : html` <em>vence</em> <span class="chip-postura">${NOME_DA_POSTURA[POSTURAS[0]!]}</span>`}`)}</p>
    <p class="legenda">Se a sua Postura vencer a do rival, o Time ganha +2 em todo duelo (uns 7 pontos de chance de vitória). Só vale se você decidir até o Corte.</p>
  </div>`;
}

export const NOME_DA_PRESSAO: Record<Pressao, string> = { BAIXA: 'Baixa', NORMAL: 'Normal', ALTA: 'Alta' };
export const DESCRICAO_DA_PRESSAO: Record<Pressao, string> = {
  BAIXA: 'O Time espera atrás: rouba menos, mas deixa pouco espaço nas costas e a bola longa do rival rende pouco.',
  NORMAL: 'Sem mudar nada (é a Pressão quando o Técnico não escolhe).',
  ALTA: 'O Time sobe a linha e aperta a saída de bola: rouba mais no campo do rival, mas deixa espaço nas costas.',
};

/** Nome da Formação (com o apelido, se tiver); a que o site não conhece sai como veio. */
function nomeDaFormacao(f: string): string {
  if (!ehFormacao(f) && !ehFormacaoT4(f)) return f;
  const d = descricaoDaFormacao(f);
  return d.jogada ? `${d.nome} (${d.jogada})` : d.nome;
}

/** A linha do plano na cartela; a Pressão só aparece onde ela vale (Liga da T5 em diante). */
export function planoDaEscalacao(p: NonNullable<NonNullable<PartidaPublica['planos']>['mandante']>): Html {
  const item = (rotulo: string, valor: string) => html`<span class="par"><span>${rotulo}</span> <strong>${valor}</strong></span> `;
  return html`<p class="plano-da-escalacao">${item('Formação', nomeDaFormacao(p.formacao))}${item('Postura', NOME_DA_POSTURA[p.postura])}${p.pressao ? item('Pressão', NOME_DA_PRESSAO[p.pressao]) : ''}</p>`;
}

/** Pressão sem a bola (ADR-0208, T5): só o Técnico vê e escolhe; fica em segredo até o Corte. */
function formularioDaPressao(atual: Pressao): Html {
  return html`<form class="escolha-t2" data-tipo="PRESSAO">
      <p><strong>Pressão</strong>: como o Time defende sem a bola. Pressão alta ganha da saída curta pelo meio e perde para a bola longa; a baixa é o contrário. Em segredo até o Corte.</p>
      <fieldset class="opcoes-t2">${PRESSOES.map((x) => html`<label class="opcao-t2"><input type="radio" name="valor" value="${x}" ${x === atual ? 'checked' : ''} /><span><strong>${NOME_DA_PRESSAO[x]}</strong><small>${DESCRICAO_DA_PRESSAO[x]}</small></span></label>`)}</fieldset>
      <p><button type="submit" class="botao">Salvar a Pressão</button></p>${estado()}
    </form>`;
}

/** Formação, Postura e titulares fixados: só o Técnico decide (ADR-0158). */
function formulariosDoPlano(p: PainelDoTime): Html {
  const pl = p.plano!;
  const formacao = formacaoValendo(pl.formacao);
  const postura = pl.postura;
  const fixados = new Set(pl.fixados);
  const eu = 'Salvar';
  return html`<details class="dobra escolhas-no-time" data-dobra="plano-t3"><summary>Mudar o plano <small>Formação, Postura${pl.pressao ? ', Pressão' : ''} e titulares</small></summary>
    <form class="escolha-t2" data-tipo="FORMACAO">
      <fieldset class="opcoes-t2 formacoes">${formacoesDaTemporada().map((f) => {
        const x = descricaoDaFormacao(f);
        return html`<label class="opcao-t2 opcao-formacao"><input type="radio" name="valor" value="${f}" ${f === formacao ? 'checked' : ''} />${desenhoDaFormacao(f)}<span><strong>${x.nome}${x.jogada ? html` <em class="jogada-formacao">${x.jogada}</em>` : ''}</strong><small>${x.linha}</small></span></label>`;
      })}</fieldset>
      <p><button type="submit" class="botao">${eu} a Formação</button></p>${estado()}
    </form>
    <form class="escolha-t2" data-tipo="POSTURA">
      <fieldset class="opcoes-t2">${POSTURAS.map((x) => html`<label class="opcao-t2"><input type="radio" name="valor" value="${x}" ${x === postura ? 'checked' : ''} /><span><strong>${NOME_DA_POSTURA[x]}</strong></span></label>`)}</fieldset>
      <p><button type="submit" class="botao">${eu} a Postura</button></p>${estado()}
    </form>
    ${pl.pressao ? formularioDaPressao(pl.pressao) : ''}
    <form class="escolha-t2" data-tipo="FIXADOS" data-maximo="${maximoDeFixados(p)}">
      <p><strong>Titulares fixados</strong>: até ${maximoDeFixados(p)} que entram mesmo sem Presença. Quem foi fixado no jogo anterior descansa neste: joga só pela Presença.</p>
      ${vagasDaFormacao(formacao)}
      <fieldset class="opcoes-t2">${ordemDe(p.vagas).flatMap((pos) =>
        p.elenco.filter((x) => x.posicao === pos).map((x) => {
          const trava = travaDoFixado(pl, x.id);
          return html`<label class="opcao-t2${trava ? ' descansa' : ''}"><input type="checkbox" name="valor" value="${x.id}" ${fixados.has(x.id) && !trava ? 'checked' : ''} ${trava ? 'disabled' : ''} /><span><strong>${x.nome}</strong><small>${NOME_DA_POSICAO[pos]} · OVR ${x.ovr}${semAtuar(x)}${trava ? ` · ${trava}` : ''}</small>${jaConfirmou(pl, x.id)}</span></label>`;
        }),
      )}</fieldset>
      <p><button type="submit" class="botao">${eu} os titulares</button></p>${estado()}
    </form>
  </details>`;
}

/** O que fica sempre com o Capitão (ADR-0112). Quem não é Capitão só vê. */
function blocoDoCapitao(p: PainelDoTime): Html {
  const pl = p.plano!;
  const capitao = p.papel === 'CAPITAO';
  const escanteio = pl.escanteio.length ? pl.escanteio.map((id, k) => (k ? `reserva ${nomeDe(p, id)}` : nomeDe(p, id))).join(', ') : 'sorteado';
  const marcacao = pl.marcacao ? html`${nomeDe(p, pl.marcacao.marcador)} em ${nomeDe(p, pl.marcacao.alvo)} <span class="segredo">segredo</span>` : html`sem Marcação`;
  const linha = p.elenco.filter((x) => x.posicao !== 'GOL');
  const marcadores = p.elenco.filter((x) => x.posicao === 'ZAG' || x.posicao === 'LAT' || x.posicao === 'VOL' || x.posicao === 'MEI');
  return html`<details class="dobra do-capitao" data-dobra="do-capitao"><summary>Do Capitão <small>escanteio, Marcação, Grito e Chamada</small></summary>
    <ul class="linhas-do-plano">
      <li><span>Escanteio</span><span>${escanteio}</span></li>
      <li><span>Marcação</span><span>${marcacao}</span></li>
      <li><span>Grito</span><span>${gritoDoTime(p.time, p.grito)}</span></li>
    </ul>
    ${capitao
      ? html`<form class="escolha-t2" data-tipo="ESCANTEIO">
          <label>Cobrador de escanteio<select name="valor"><option value="">Sorteado</option>${linha.map((x) => html`<option value="${x.id}" ${pl.escanteio[0] === x.id ? 'selected' : ''}>${x.nome}</option>`)}</select></label>
          <label>Reserva<select name="valor"><option value="">Nenhum</option>${linha.map((x) => html`<option value="${x.id}" ${pl.escanteio[1] === x.id ? 'selected' : ''}>${x.nome}</option>`)}</select></label>
          <p><button type="submit" class="botao">Salvar o escanteio</button></p>${estado()}
        </form>
        <form class="escolha-t2" data-tipo="MARCACAO">
          <label>Quem marca<select name="marcador"><option value="">Sem Marcação</option>${marcadores.map((x) => html`<option value="${x.id}" ${pl.marcacao?.marcador === x.id ? 'selected' : ''}>${x.nome} (${NOME_DA_POSICAO[x.posicao]})</option>`)}</select></label>
          <label>Quem é marcado${p.jogo ? ` (${curto(p.jogo.adversario)})` : ''}<select name="alvo"><option value="">—</option>${(p.adversarios ?? []).map((x) => html`<option value="${x.id}" ${pl.marcacao?.alvo === x.id ? 'selected' : ''}>${x.nome} (${NOME_DA_POSICAO[x.posicao]})</option>`)}</select></label>
          <p class="legenda">O marcador ganha vantagem nos duelos com ele, mas faz mais faltas. Fica em segredo até o jogo.</p>
          <p><button type="submit" class="botao">Salvar a Marcação</button></p>${estado()}
        </form>
        <form class="escolha-t2 grito" data-tipo="GRITO">
          <p><strong>Grito da Temporada</strong>: vai na faixa da torcida depois de cada gol. Escolha na Janela; vale a Temporada toda.</p>
          ${GRITOS_DA_TEMPORADA[p.time].map((g, k) => html`<label class="opcao-grito"><input type="radio" name="valor" value="${k}" ${p.grito === k ? 'checked' : ''}><span>${g}</span></label>`)}
          <p><button type="submit" class="botao">Salvar o Grito</button></p>${estado()}
        </form>
        <div class="escolha-t2"><p><strong>Chamada da Presença</strong>: avisa o Elenco no App para confirmar antes do Corte (uma por jogo).</p>
          <p><button type="button" class="botao secundario" data-acao="CHAMADA">Chamar o Elenco</button></p>${estado()}</div>`
      : html`<p class="legenda">Escolhas do Capitão${p.capitao ? ` @${p.capitao}` : ''}, mesmo com Técnico.</p>`}
  </details>`;
}

/** Aba Contratações (Técnico, ou Capitão sem Técnico). */
export function abaContratacoes(p: PainelDoTime, agora = Date.now()): Html {
  const pessoa = (x: PessoaNoPainel, sub: string) =>
    html`<div class="quem">${x.time ? escudoImg(x.time, 1) : ''}<p><strong>${x.nome}</strong><small>${sub}</small></p><span class="ovr">${x.ovr}</span></div>`;
  const botoes = (tipo: string, id: number) =>
    html`<div class="acoes-mercado"><button type="button" class="botao" data-acao="${tipo}" data-valor="ACEITAR:${id}">Aceitar</button><button type="button" class="botao secundario" data-acao="${tipo}" data-valor="RECUSAR:${id}">Recusar</button></div>${estado()}`;
  const convites = p.convites ?? [];
  return html`<section class="placa mesa-do-tecnico" aria-labelledby="titulo-vagas">
    <h2 id="titulo-vagas" class="secao">Vagas ${doTime(p.time)}</h2>
    <div class="vagas-posicao">${ordemDe(p.vagas).map((pos) => {
      const v = p.vagas[pos];
      const cheia = v.ocupadas >= v.limite;
      return html`<div class="vaga-posicao ${cheia ? 'cheia' : ''}"><small>${NOME_DA_POSICAO[pos]}</small><strong>${v.ocupadas}/${v.limite}</strong><small>${v.fila ? `fila: ${v.fila}` : cheia ? 'completo' : `${v.limite - v.ocupadas} vaga${v.limite - v.ocupadas > 1 ? 's' : ''}`}</small></div>`;
    })}</div>
    <h3>Pedidos para entrar <span class="contador-mercado">· ${p.pedidos?.length ?? 0}</span></h3>
    ${p.pedidos?.length
      ? html`<ul class="lista-mercado">${p.pedidos.map(
          (x) => html`<li class="cartao-mercado">${pessoa({ ...x.jogador, time: x.jogador.de }, `${NOME_DA_POSICAO[x.jogador.posicao]} · vem ${doTime(x.jogador.de)}`)}
            <p class="prazo">Sem resposta, vale como aceito em <strong>${faltaPara(x.prazo, agora)}</strong>.</p>
            ${x.peloPrazo ? html`<p class="legenda">É da sua Posição: o Capitão não decide, vale o prazo.</p>` : botoes('PEDIDO', x.id)}</li>`,
        )}</ul>`
      : html`<p class="legenda">Nenhum pedido agora.</p>`}
    ${p.saidas?.length
      ? html`<h3>Querem levar do seu Time <span class="contador-mercado">· ${p.saidas.length}</span></h3>
        <ul class="lista-mercado">${p.saidas.map(
          (x) => html`<li class="cartao-mercado">${pessoa({ ...x.jogador, time: x.para }, `${NOME_DA_POSICAO[x.jogador.posicao]} · Convite ${doTime(x.para)} · sem Vínculo`)}
            <p class="prazo">Sem resposta, ele vai em <strong>${faltaPara(x.expira, agora)}</strong>.</p>
            <div class="acoes-mercado"><button type="button" class="botao secundario" data-acao="CONVITE_ORIGEM" data-valor="RECUSAR:${x.id}">Segurar</button><button type="button" class="botao" data-acao="CONVITE_ORIGEM" data-valor="ACEITAR:${x.id}">Liberar</button></div>${estado()}</li>`,
        )}</ul>`
      : ''}
    <h3>Convites que você mandou <span class="contador-mercado">· ${convites.length} de 3</span></h3>
    ${convites.length
      ? html`<ul class="lista-mercado">${convites.map((x) => html`<li class="cartao-mercado">${pessoa(x.jogador, `${NOME_DA_POSICAO[x.jogador.posicao]}${x.jogador.time ? ` · ${curto(x.jogador.time)}` : ''}`)}<p class="prazo">${x.semAceite ? html`Sem Vínculo: ele vem para o Time em <strong>${faltaPara(x.expira, agora)}</strong>, sem precisar aceitar` : html`Esperando a resposta · expira em <strong>${faltaPara(x.expira, agora)}</strong>`}</p></li>`)}</ul>`
      : html`<p class="legenda">Para convidar, use os Jogadores disponíveis em Meu Time.</p>`}
    <h3>Trocas casadas <span class="contador-mercado">· ${p.trocas?.length ?? 0}</span></h3>
    ${p.trocas?.length
      ? html`<ul class="lista-mercado">${p.trocas.map(
          (x) => html`<li class="cartao-mercado"><div class="troca-casada">${pessoa(x.a, `${NOME_DA_POSICAO[x.a.posicao]}${x.a.time ? ` · ${curto(x.a.time)}` : ''}`)}<span class="seta">⇄</span>${pessoa(x.b, `${NOME_DA_POSICAO[x.b.posicao]}${x.b.time ? ` · ${curto(x.b.time)}` : ''}`)}</div>
            <ul class="aceites"><li class="${x.aceiteA ? 'ok' : ''}">${x.a.nome}</li><li class="${x.aceiteB ? 'ok' : ''}">${x.b.nome}</li><li class="${x.timeA ? 'ok' : ''}">${x.a.time ? curto(x.a.time) : 'Time'}</li><li class="${x.timeB ? 'ok' : ''}">${x.b.time ? curto(x.b.time) : 'Time'}</li></ul>
            <p class="prazo">Sem resposta dos Times, vale como aceito em <strong>${faltaPara(x.expira, agora)}</strong> (se os dois Jogadores aceitarem).</p>${botoes('TROCA', x.id)}</li>`,
        )}</ul>`
      : html`<p class="legenda">Nenhuma Troca casada agora.</p>`}
    <h3>Fila de espera</h3>
    ${p.fila?.length
      ? html`<div class="lista-mercado">${p.fila.map(
          (f) => html`<div class="cartao-mercado fila-posicao"><h4>${pluralDaPosicao(f.posicao)}</h4><ol>${f.lista.map((x, k) => html`<li><b>${k + 1}</b><span>@${x.username} <small>(${x.time ? `${curto(x.time)}, OVR ${x.ovr}` : 'novato'})</small></span></li>`)}</ol></div>`,
        )}</div><p class="legenda">Quando abrir vaga, o primeiro da Fila vira pedido para você (novato entra direto).</p>`
      : html`<p class="legenda">Ninguém na Fila.</p>`}
  </section>`;
}

/**
 * Jogadores disponíveis (ADR-0123), na página Meu Time de quem decide: de outros Times, sem a
 * troca usada, por OVR. Posição com vaga no Time: Convidar; Posição cheia: Troca casada com alguém
 * do Time na mesma Posição. Quem não tem Vínculo (ADR-0124) vem marcado: não precisa aceitar.
 */
export function blocoDisponiveis(p: PainelDoTime, filtro: Posicao | '' = '', fechado: 'COPA' | 'SUPERCOPA' | null = null, travados: readonly TimeId[] = []): Html {
  const lista = (p.disponiveis ?? []).filter((x) => !filtro || x.posicao === filtro);
  const convidados = new Set((p.convites ?? []).map((c) => c.jogador.id));
  const abertos = p.convites?.length ?? 0;
  const acao = (x: PessoaNoPainel & { time: TimeId }) => {
    if (fechado) return html``;
    if (travados.includes(x.time)) return html`<p class="legenda">Time travado pelo Mundial ou pela Supercopa.</p>`;
    if (convidados.has(x.id)) return html`<p class="legenda">Convite enviado.</p>`;
    // Painel sem as vagas desta Posição: mostra o Jogador sem botão, em vez de derrubar a página.
    const v = p.vagas[x.posicao] as PainelDoTime['vagas'][Posicao] | undefined;
    if (!v) return html``;
    if (v.ocupadas < v.limite) {
      return abertos >= 3
        ? html`<p class="legenda">Você já tem 3 Convites abertos.</p>`
        : html`<form class="escolha-t2" data-tipo="CONVIDAR"><input type="hidden" name="valor" value="${x.id}" /><div class="acoes-mercado"><button type="submit" class="botao">Convidar</button></div>${estado()}</form>`;
    }
    const meus = p.elenco.filter((m) => m.posicao === x.posicao);
    return meus.length
      ? html`<form class="escolha-t2" data-tipo="TROCA_PROPOR"><label>Posição cheia: Troca casada por<select name="valor">${meus.map((m) => html`<option value="${m.id}:${x.id}">${m.nome} (OVR ${m.ovr})${m.vinculo === false ? ' · sem Vínculo' : ''}</option>`)}</select></label><div class="acoes-mercado"><button type="submit" class="botao secundario">Propor Troca casada</button></div>${estado()}</form>`
      : html``;
  };
  return html`<section class="placa mesa-do-tecnico" aria-labelledby="titulo-disponiveis">
    <h2 id="titulo-disponiveis" class="secao">Jogadores disponíveis <small>${lista.length} · por OVR</small></h2>
    <p class="legenda">De outros Times, com a troca livre: quem dá para trazer agora. Quem não tem Vínculo não responde pelo site: o Convite vale como aceito no fim do prazo (24 horas), a não ser que o Time dele segure; na Troca casada, o aceite dele já conta.</p>
    ${fechado ? html`<p>${fechado === 'COPA' ? 'Durante a Copa ninguém troca de time: Convites e Trocas casadas voltam depois da Final da Copa.' : 'O seu Time está travado pelo Mundial ou pela Supercopa: Convites e Trocas casadas voltam quando ele for liberado.'}</p>` : ''}
    <label class="filtro-disponiveis"><span>Posição</span><select data-filtro-disponiveis><option value="">Todas</option>${ordemDe(p.vagas).map((pos) => html`<option value="${pos}" ${filtro === pos ? 'selected' : ''}>${NOME_DA_POSICAO[pos]}</option>`)}</select></label>
    ${lista.length
      ? html`<ul class="lista-mercado">${lista.map(
          (x) => html`<li class="cartao-mercado disponivel"><div class="quem">${escudoImg(x.time, 1)}<p><a href="#/jogador/${x.id}"><strong>${x.nome}</strong></a><small>${NOME_DA_POSICAO[x.posicao]} · ${curto(x.time)}${x.vinculo === false ? ' · sem Vínculo' : ''}</small></p><span class="ovr">${x.ovr}</span></div>${acao(x)}</li>`,
        )}</ul>`
      : html`<p class="legenda">Ninguém disponível${filtro ? ' nessa Posição' : ''} agora.</p>`}
  </section>`;
}

/**
 * Para quem tem Vínculo e é de outro Time: as vagas por Posição e o pedido para jogar aqui; para
 * quem decide noutro Time, Convidar e propor Troca casada com o Elenco deste.
 */
export function blocoDoOutroTime(time: TimeId, eu: JogadorPublico | null, meuPainel: PainelDoTime | null, elenco: JogadorPublico[], filas: Partial<Record<Posicao, number>>, tecnico: string | null, limite: Record<Posicao, number>, fechado: 'COPA' | 'SUPERCOPA' | null = null, meuElenco: readonly JogadorPublico[] = []): Html {
  // Copa em andamento (ADR-0088): ninguém troca de Time; os pedidos voltam depois da Final da Copa.
  if (fechado && (eu || (meuPainel && meuPainel.pedidos !== undefined))) {
    const texto = fechado === 'COPA' ? 'Durante a Copa ninguém troca de time: pedidos, Convites e Trocas casadas voltam depois da Final da Copa.' : 'Um dos dois Times está travado pelo Mundial ou pela Supercopa: pedidos, Convites e Trocas casadas voltam quando ele for liberado.';
    return html`<section class="placa jogar-aqui"><h2 class="secao">Trocas de Time</h2><p>${texto}</p></section>`;
  }
  const n = (pos: Posicao) => elenco.filter((x) => x.posicao === pos).length;
  const decide = meuPainel && meuPainel.pedidos !== undefined;
  const pedir = eu
    ? html`<section class="placa jogar-aqui" aria-labelledby="titulo-jogar">
        <h2 id="titulo-jogar" class="secao">Jogar ${noTime(time)} <small>${tecnico ? `Técnico: ${tecnico}` : 'sem Técnico'}</small></h2>
        <p>Escolha a Posição.${tecnico ? ' O Técnico tem até 24h para responder; sem resposta, você entra.' : ''}</p>
        <form class="escolha-t2" data-tipo="JOGAR_AQUI" data-time="${time}">
          <fieldset class="opcoes-t2">${ordemDe(limite).map((pos) => {
            const cheia = n(pos) >= limite[pos];
            const fila = filas[pos] ?? 0;
            return html`<label class="opcao-t2 ${cheia ? 'cheia' : ''}"><input type="radio" name="valor" value="${pos}" ${pos === eu.posicao ? 'checked' : ''} /><span><strong>${NOME_DA_POSICAO[pos]}</strong><small>${cheia ? `Cheio (${n(pos)}/${limite[pos]}) · entra na Fila${fila ? ` (${fila} esperando)` : ''}` : `${limite[pos] - n(pos)} vaga${limite[pos] - n(pos) > 1 ? 's' : ''}`}${pos === eu.posicao ? ' · sua Posição hoje' : ''}</small></span></label>`;
          })}</fieldset>
          <div class="acoes-mercado"><button type="submit" class="botao">Quero jogar aqui</button></div>${estado()}
        </form>
        <p class="legenda">Usa a sua troca. Recusado, não gasta.</p>
        ${elenco.some((x) => x.posicao === eu.posicao)
          ? html`<form class="escolha-t2" data-tipo="TROCA_PROPOR" data-eu="${eu.id}">
              <label>Ou proponha uma Troca casada com<select name="valor">${elenco.filter((x) => x.posicao === eu.posicao).map((x) => html`<option value="${x.id}">${x.apelido ?? `@${x.username}`} (OVR ${x.ovr})</option>`)}</select></label>
              <p><button type="submit" class="botao secundario">Propor Troca casada</button></p>${estado()}
            </form>`
          : ''}
      </section>`
    : html``;
  // Troca casada de quem decide (ADR-0111): um Jogador deste Time por um do seu, da mesma Posição.
  // Cada opção já é um par válido, agrupado pelo Jogador deste Time.
  const nome = (x: JogadorPublico) => x.apelido ?? `@${x.username}`;
  // Com o painel novo (ADR-0123), só os pares que podem acontecer: o deles com a troca livre.
  // Quem não tem Vínculo (ADR-0124) entra sem precisar aceitar. Painel antigo: todos da Posição.
  const livres = meuPainel?.disponiveis ? new Set(meuPainel.disponiveis.map((x) => x.id)) : null;
  const vinculados = meuPainel?.vinculadosDeFora ? new Set(meuPainel.vinculadosDeFora) : null;
  const pares = elenco
    .filter((x) => !livres || livres.has(x.id))
    .map((x) => ({ deles: x, meus: meuElenco.filter((m) => m.posicao === x.posicao) }))
    .filter((g) => g.meus.length > 0);
  const marca = (x: JogadorPublico) => (livres && !livres.has(x.id) ? ' · já usou a troca' : vinculados && !vinculados.has(x.id) ? ' · sem Vínculo: não precisa aceitar' : '');
  const trocar = decide && pares.length
    ? html`<form class="escolha-t2" data-tipo="TROCA_PROPOR">
          <label>Troca casada<select name="valor">${pares.map(
            (g) => html`<optgroup label="${nome(g.deles)} (${NOME_DA_POSICAO[g.deles.posicao]}, OVR ${g.deles.ovr})">${g.meus.map(
              (m) => html`<option value="${m.id}:${g.deles.id}">${nome(g.deles)} por ${nome(m)} (OVR ${m.ovr})</option>`,
            )}</optgroup>`,
          )}</select></label>
          <p class="legenda">Para Posição cheia: um por um, da mesma Posição. Quem tem Vínculo aceita pelo site; o aceite de quem não tem já conta. O outro Time pode recusar até o prazo.</p>
          <p><button type="submit" class="botao secundario">Propor Troca casada</button></p>${estado()}
        </form>`
    : html``;
  const convidar = decide
    ? html`<section class="placa jogar-aqui">
        <h2 class="secao">Trazer ${doTime(time)} <small>para ${oTime(meuPainel!.time)}</small></h2>
        <form class="escolha-t2" data-tipo="CONVIDAR">
          <label>Convidar<select name="valor">${[...elenco]
            .sort((a, b) => Number(!!livres && !livres.has(a.id)) - Number(!!livres && !livres.has(b.id)) || b.ovr - a.ovr)
            .map((x) => html`<option value="${x.id}">${x.apelido ?? `@${x.username}`} (${NOME_DA_POSICAO[x.posicao]}, OVR ${x.ovr})${marca(x)}</option>`)}</select></label>
          <p class="legenda">Até 3 Convites abertos, cada um vale 24h. Quem não tem Vínculo não responde pelo site: no fim do prazo, ele vem, a não ser que o Time dele segure.</p>
          <p><button type="submit" class="botao">Convidar</button></p>${estado()}
        </form>
        ${trocar}
      </section>`
    : html``;
  return html`${pedir}${convidar}`;
}

/** Convites e Trocas casadas que chegaram para o Jogador, e o que ele pediu (no painel dele). */
export function blocoDoMercado(m: MercadoDoJogador, agora = Date.now()): Html {
  const nada = !m.convites.length && !m.trocas.length && !m.pedido && !m.fila && !m.serTecnico;
  if (nada) return html``;
  return html`${m.convites.map(
    (c) => html`<section class="placa convite-recebido">
      <div class="titulo-convite">${escudoImg(c.time, 2)}<div><h2 class="secao" style="margin:0">${maiuscula(oTime(c.time))} quer você!</h2><small>Convite de ${c.autor}</small></div></div>
      <p>Se aceitar, você vira <strong>${NOME_DA_POSICAO[c.posicao].toLowerCase()} ${doTime(c.time)}</strong> agora e usa a sua troca. Leva as Habilidades, o OVR e a camisa (se o número estiver livre).</p>
      <p class="prazo">Expira em <strong>${faltaPara(c.expira, agora)}</strong>.</p>
      <div class="acoes-mercado"><button type="button" class="botao" data-acao="CONVITE" data-valor="ACEITAR:${c.id}">Aceitar o convite</button><button type="button" class="botao secundario" data-acao="CONVITE" data-valor="RECUSAR:${c.id}">Agora não</button></div>${estado()}
    </section>`,
  )}${m.trocas.map(
    (t) => html`<section class="placa convite-recebido">
      <h2 class="secao" style="margin:0">Troca casada</h2>
      <p>Trocar de lugar com <strong>${t.comQuem.nome}</strong>${t.comQuem.time ? ` ${doTime(t.comQuem.time)}` : ''} (${NOME_DA_POSICAO[t.comQuem.posicao]}, OVR ${t.comQuem.ovr}). ${t.outroAceitou ? 'Ele já aceitou.' : 'Ele ainda não respondeu.'}</p>
      <p class="prazo">Expira em <strong>${faltaPara(t.expira, agora)}</strong>.</p>
      ${t.aceitei
        ? html`<p class="legenda">Você aceitou. Falta ${t.outroAceitou ? 'os Times (ou o prazo)' : 'ele'}.</p>`
        : html`<div class="acoes-mercado"><button type="button" class="botao" data-acao="TROCA" data-valor="ACEITAR:${t.id}">Aceitar a troca</button><button type="button" class="botao secundario" data-acao="TROCA" data-valor="RECUSAR:${t.id}">Recusar</button></div>${estado()}`}
    </section>`,
  )}${m.pedido || m.fila || m.serTecnico
    ? html`<section class="placa"><h2 class="secao">Seus pedidos</h2><ul class="linhas-do-plano">
        ${m.pedido ? html`<li><span>Transferência</span><span>${NOME_DA_POSICAO[m.pedido.posicao]} ${doTime(m.pedido.para)}: esperando o Time (até ${faltaPara(m.pedido.prazo, agora)})</span></li>` : ''}
        ${m.fila ? html`<li><span>Fila</span><span>${m.fila.vez}º para ${NOME_DA_POSICAO[m.fila.posicao].toLowerCase()} ${doTime(m.fila.time)}</span></li>` : ''}
        ${m.serTecnico ? html`<li><span>Técnico</span><span>Pedido para treinar ${oTime(m.serTecnico)}, esperando a aprovação da Liga</span></li>` : ''}
      </ul></section>`
    : ''}`;
}

/** Ser Técnico deste Time (Jogador com Vínculo, Time sem Técnico): pendura as chuteiras quando aprovado. */
export function blocoSerTecnico(time: TimeId): Html {
  return html`<details class="dobra placa ser-tecnico"><summary>Ser o Técnico ${doTime(time)} <small>pendurar as chuteiras</small></summary>
    <p>O Técnico cuida do Time: Formação, Postura, titulares, Pedidos e Convites. Para isso você deixa de jogar, mas guarda o boneco, a Carreira, as Moedas e os Itens, e pode voltar na Janela da próxima temporada.</p>
    <p><button type="button" class="botao secundario" data-acao="SER_TECNICO" data-valor="${time}">Pedir para ser o Técnico</button></p>${estado()}
  </details>`;
}

/** O valor de um formulário do painel. */
export function valorDoPainel(form: HTMLFormElement): string | string[] | null {
  const dados = new FormData(form);
  const tipo = form.dataset.tipo;
  if (tipo === 'FIXADOS') return dados.getAll('valor').map(String).slice(0, Number(form.dataset.maximo) || 3);
  if (tipo === 'ESCANTEIO') return [...new Set(dados.getAll('valor').map(String).filter(Boolean))];
  if (tipo === 'MARCACAO') {
    const m = String(dados.get('marcador') ?? '');
    const a = String(dados.get('alvo') ?? '');
    return m && a ? `${m}:${a}` : '';
  }
  // Do Jogador: ele mesmo (data-eu) e o escolhido; de quem decide: o par já vem no valor.
  if (tipo === 'TROCA_PROPOR') return form.dataset.eu ? `${form.dataset.eu}:${String(dados.get('valor') ?? '')}` : String(dados.get('valor') ?? '');
  const v = dados.get('valor');
  return v ? String(v) : null;
}

/** Postura e Formação da Sugestão (ou do Plano) para a escalação provável. */
export const formacaoDoPainel = (p: PainelDoTime | null): Formacao | FormacaoT4 | null => (p?.plano ? formacaoValendo(p.plano.formacao) : null);
export type { Postura };
