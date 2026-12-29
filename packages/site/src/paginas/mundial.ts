/** Chave do Mundial da Mata em Jogos (ADR-0232): os confrontos e por que ficaram assim. */
import { PONTOS_DO_TITULO, type LigaPublica, type MundialPublico } from '@liga/shared';
import { abas } from '../abas.js';
import { diaLongo } from '../dados.js';
import { acabou, contaDosPontos, desempate, ehParcial, fasesDoMundial, jogosDoMundial, NOME_DO_TITULO, nomeDoTitulo, type FaseDaChave, type JogoDaChave, type LadoDaChave } from '../mundial.js';
import { curto, escudoImg, html, taca, type Html } from '../ui.js';
import { jogo, type Vaga } from './chave.js';

const UM_DIA = 24 * 3600_000;

function vaga(x: LadoDaChave, j: JogoDaChave): Vaga {
  const vazia = { gols: null, penaltis: null, vence: false, dica: 'Posição no ranking do Mundial' };
  if (x.tipo === 'FOLGA') return { ...vazia, time: null, semente: null, espera: 'Folga' };
  if (x.tipo === 'EM_ABERTO') return { ...vazia, time: null, semente: `${x.posicao}º`, espera: 'Vaga em aberto' };
  if (x.tipo === 'VENCEDOR') return { ...vazia, time: null, semente: null, espera: `Vencedor ${x.de}` };
  const p = acabou(j.partida) ? j.partida! : null;
  const lado = p?.mandante === x.time ? 'mandante' : 'visitante';
  return {
    ...vazia,
    time: x.time,
    semente: `${x.posicao}º`,
    gols: p ? p.placar![lado] : null,
    penaltis: p?.placar!.penaltis ? p.placar!.penaltis[lado] : null,
    vence: p?.classificado === x.time,
  };
}

function desenharFase(f: FaseDaChave, dia: string | null, seguinte: string | undefined, parcial: boolean): Html {
  return html`<div class="copa-etapa"><div class="copa-etapa-topo"><h3>${f.nome}${dia ? html` <small>${dia}</small>` : ''}</h3></div><div class="copa-jogos">${f.jogos.map((j) => {
    const folga = j.b.tipo === 'FOLGA';
    return jogo({ titulo: j.titulo, ...(j.partida ? { p: j.partida } : {}), a: vaga(j.a, j), b: vaga(j.b, j), ...(folga ? { nota: `Direto para a ${seguinte}` } : {}), projetado: parcial });
  })}</div></div>`;
}

const lista = (xs: string[], fim: string) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', da ')}${fim}${xs.at(-1)}`);

/** "Faltam os campeões da Série A e da Série B da T4." e as Temporadas que ainda vêm. */
function oQueFalta(m: MundialPublico): string {
  const daAtual = m.emAberto.length ? `${m.emAberto.length > 1 ? 'Faltam os campeões' : 'Falta o campeão'} da ${lista(m.emAberto.map((t) => NOME_DO_TITULO[t.tipo]), ' e da ')} da T${m.emAberto[0]!.temporada}.` : '';
  const porVir = m.porVir.length ? `${daAtual ? 'Depois ainda vêm' : 'Ainda faltam'} os Títulos da ${lista(m.porVir.map((n) => `T${n}`), ' e da ')}.` : '';
  return [daAtual, porVir].filter(Boolean).join(' ');
}

/** As fases com o campeão no fim. */
function chave(l: LigaPublica, m: MundialPublico, id = 'mundial'): Html {
  const fases = fasesDoMundial(l, m);
  const parcial = ehParcial(m);
  // Uma fase por dia (ADR-0211): marcada a primeira, já dá para dizer o dia das outras.
  const primeiro = jogosDoMundial(l, m).find((p) => p.rodada === fases[0]!.rodada)?.apito;
  const campeao = fases.at(-1)!.jogos[0]!.vencedor?.time;
  return html`<section class="chave-bloco chave-copa chave-mundial" aria-labelledby="titulo-${id}">
    <h2 id="titulo-${id}" class="secao">${id === 'proximo' ? 'Próximo Mundial' : 'Mundial da Mata'} <small>${m.edicao}ª edição</small></h2>
    <p class="legenda">Jogo único: empate vai para os pênaltis. O número ao lado do Time é a posição no ranking.</p>
    ${parcial
      ? html`<p class="legenda"><strong>Chave parcial.</strong> ${oQueFalta(m)} Cada campeão entra quando a competição dele acaba, e a ordem ainda pode mudar. O Mundial começa dois dias depois do fim da T${m.temporada - 1}.</p>`
      : ''}
    ${fases.map((f, k) => desenharFase(f, primeiro ? diaLongo(new Date(Date.parse(primeiro) + k * UM_DIA).toISOString()) : null, fases[k + 1]?.nome, parcial))}
    <div class="trofeu-vaga ${campeao ? 'tem-campeao' : ''}">
      ${taca(40, 'trofeu trofeu-mundial')}
      ${campeao ? html`<a href="#/time/${campeao}">${escudoImg(campeao, 2)}<span>${curto(campeao)}</span></a>` : ''}
      <span class="trofeu-espera">Campeão do Mundial</span>
    </div>
  </section>`;
}

const MOTIVO = { TITULOS: 'tem mais Títulos', RECENTE: 'tem o Título mais recente', SORTEIO: 'ganhou no sorteio' } as const;

/** O ranking com a conta de cada Time e as regras que montam a chave. */
function explicacao(l: LigaPublica, m: MundialPublico, id = 'porque'): Html {
  const primeira = fasesDoMundial(l, m)[0]!;
  const adversario = (posicao: number): string => {
    const j = primeira.jogos.find((x) => [x.a, x.b].some((y) => 'posicao' in y && y.posicao === posicao))!;
    const outro = 'posicao' in j.a && j.a.posicao === posicao ? j.b : j.a;
    return outro.tipo === 'TIME' ? `Pega o ${outro.posicao}º` : outro.tipo === 'EM_ABERTO' ? `Pega o ${outro.posicao}º` : 'Folga';
  };
  const folgas = primeira.jogos.filter((j) => j.b.tipo === 'FOLGA').length;
  const temVice = m.ranking.some((x) => x.vice);
  const p = PONTOS_DO_TITULO;
  return html`<section class="ranking-copa ranking-mundial" aria-labelledby="titulo-${id}">
    <h2 id="titulo-${id}" class="secao">Por que está assim? <small>o ranking monta a chave</small></h2>
    <div class="placa">
      <p class="ranking-regra">Quem ganhou Título da T${m.temporada - 4} à T${m.temporada - 1} joga o Mundial. Cada Título vale pontos: <strong>Supercopa ${p.SUPERCOPA}, Série A ${p.A}, Copa ${p.COPA} e Série B ${p.B}</strong>.${m.edicao === 1 ? ' A Liga da T1 e da T2 conta como Série A.' : ''}</p>
      <ol class="com-lugar">
        ${m.ranking.map((x, i) => {
          const motivo = desempate(m, i);
          return html`<li>
            <span class="ranking-lugar">${i + 1}</span>
            ${escudoImg(x.time, 1)}
            <span class="ranking-time">${curto(x.time)} · ${x.pontos} ${x.pontos === 1 ? 'ponto' : 'pontos'}<small>${contaDosPontos(x)}</small>${motivo ? html`<small>Na frente do ${i + 2}º: ${MOTIVO[motivo]}</small>` : ''}</span>
            <span class="ranking-destino">${adversario(i + 1)}</span>
          </li>`;
        })}
        ${m.emAberto.map(
          (t) => html`<li class="em-aberto">
            <span class="ranking-lugar">?</span>
            <span class="escudo-vazio" aria-hidden="true"></span>
            <span class="ranking-time">Campeão da ${nomeDoTitulo(t)}<small>Vai somar ${p[t.tipo]} pontos</small></span>
            <span class="ranking-destino">Em aberto</span>
          </li>`,
        )}
        ${m.porVir.length
          ? html`<li class="em-aberto">
            <span class="ranking-lugar">?</span>
            <span class="escudo-vazio" aria-hidden="true"></span>
            <span class="ranking-time">Campeões da ${lista(m.porVir.map((n) => `T${n}`), ' e da ')}<small>Supercopa, Copa, Série A e Série B</small></span>
            <span class="ranking-destino">Por vir</span>
          </li>`
          : ''}
      </ol>
      <h3>Como a chave é montada</h3>
      <ul class="regras-do-mundial">
        <li><strong>Melhor contra pior.</strong> O 1º pega o último, o 2º pega o penúltimo, e assim por diante.</li>
        <li><strong>1º e 2º só se cruzam na Final.</strong> Cada um fica de um lado da chave.</li>
        <li><strong>${folgas && !ehParcial(m) ? `${folgas === 1 ? 'O 1º tem folga' : `Os ${folgas} primeiros têm folga`}.` : 'Sobrou vaga? Folga para os primeiros.'}</strong> ${m.porVir.length ? 'A chave cresce com o número de campeões: 4, 8 ou 16 vagas.' : `A chave tem ${primeira.jogos.length * 2} vagas.`} Quando faltam Times, os primeiros do ranking pulam a 1ª fase.</li>
        <li><strong>Empate em pontos:</strong> passa na frente quem tem mais Títulos, depois o Título mais recente e, por último, sorteio.</li>
        ${temVice ? html`<li><strong>Vices completam.</strong> Com menos de 4 campeões, entram os vices dos mesmos Títulos.</li>` : ''}
        ${ehParcial(m) ? html`<li><strong>Se um Time do ranking ganhar de novo,</strong> ele soma os pontos e não ocupa vaga nova.</li>` : ''}
      </ul>
    </div>
  </section>`;
}

export function chaveDoMundialDaMata(l: LigaPublica): Html {
  if (!l.mundial) return html``;
  const proximo = l.proximoMundial;
  return abas(
    'mundial',
    [
      { id: 'chave', rotulo: 'Chave', conteudo: chave(l, l.mundial) },
      { id: 'porque', rotulo: 'Por que está assim?', conteudo: explicacao(l, l.mundial) },
      // Decidido o Mundial que abriu a Temporada, começa a corrida para o seguinte.
      { id: 'proximo', rotulo: 'Próximo', conteudo: proximo ? html`${chave(l, proximo, 'proximo')}${explicacao(l, proximo, 'porque-proximo')}` : '' },
    ],
    'chave',
  );
}
