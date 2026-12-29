/** Supercopa em Jogos (ADR-0233): o jogo que abriu a Temporada e quem já está na próxima. */
import { temSupercopa, type LigaPublica, type TemporadaNaHistoria, type TimeId } from '@liga/shared';
import { situacaoAgora } from '../dados.js';
import { supercopaDaTemporada, vagasDaProximaSupercopa } from '../supercopa.js';
import { curto, html, type Html } from '../ui.js';
import { arvore, jogo, tacaDaChave, type Vaga } from './chave.js';

const vazia = { semente: null, gols: null, penaltis: null, vence: false };

/** "Boto, campeão da Série A da T3" ou, com o mesmo Time nos dois Títulos, o vice da A. */
function porque(t: TimeId, anterior: TemporadaNaHistoria | undefined): string {
  if (!anterior) return curto(t);
  const titulo = t === anterior.campeao ? 'campeão da Série A' : t === anterior.copa?.campeao ? 'campeão da Copa' : 'vice da Série A';
  return `${curto(t)}, ${titulo} da T${anterior.numero}`;
}

export function telaDaSupercopa(l: LigaPublica): Html {
  const numero = l.temporada?.numero ?? 0;
  const p = supercopaDaTemporada(l);
  const acabou = !!p?.placar && situacaoAgora(p) === 'ENCERRADA';
  const lado = (qual: 'mandante' | 'visitante'): Vaga => ({
    ...vazia,
    time: p![qual],
    ...(acabou ? { gols: p!.placar![qual], penaltis: p!.placar!.penaltis?.[qual] ?? null, vence: p!.classificado === p![qual] } : {}),
  });
  const anterior = l.temporadas.find((t) => t.numero === numero - 1);
  const atual = p
    ? html`<section class="chave-bloco" aria-labelledby="titulo-supercopa">
        <h2 id="titulo-supercopa" class="secao">Supercopa da T${numero}</h2>
        <p class="legenda">${porque(p.mandante, anterior)}, contra ${porque(p.visitante, anterior)}.</p>
        ${arvore([[jogo({ titulo: 'Jogo único', p, a: lado('mandante'), b: lado('visitante') })]], tacaDaChave(acabou ? (p.classificado ?? null) : null, 'Campeão da Supercopa', 'trofeu trofeu-supercopa'))}
      </section>`
    : '';
  // A próxima só entra em cena quando a desta Temporada já acabou.
  const mostraProxima = temSupercopa(numero + 1) && (!p || acabou);
  const [a, copa] = vagasDaProximaSupercopa(l);
  const proxima = mostraProxima
    ? html`<section class="chave-bloco" aria-labelledby="titulo-proxima-supercopa">
        <h2 id="titulo-proxima-supercopa" class="secao">Próxima Supercopa <small>abre a T${numero + 1}</small></h2>
        <p class="legenda">O campeão da Série A enfrenta o campeão da Copa da T${numero}. Se o mesmo Time ganhar os dois, entra o vice da Série A.</p>
        ${arvore([[jogo({ titulo: 'Jogo único', a: { ...vazia, ...a }, b: { ...vazia, ...copa }, nota: 'empate vai para os pênaltis' })]], tacaDaChave(null, 'Campeão da Supercopa', 'trofeu trofeu-supercopa'))}
      </section>`
    : '';
  return html`${atual}${proxima}`;
}
