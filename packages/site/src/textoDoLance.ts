/** Texto de cada lance: a lista "Lance a lance" e a Legenda do lance usam o mesmo. */
import { ocupanteNoLance, titularesDoResultado } from '@liga/renderer';
import type { Lado, ResultadoPartida, SlotRef } from '@liga/sim';

/** O que aconteceu no lance `i`, com os nomes (titulares e depois o Banco) de quem estava em campo. */
export function textoDoLance(r: ResultadoPartida, nomes: Record<Lado, (string | null)[]>, i: number): string {
  const l = r.lances[i]!;
  // Substituição (ADR-0061): no 2º tempo, o lugar pode ser do reserva que entrou.
  const n = (s: SlotRef | undefined) => (s ? (nomes[s.lado][ocupanteNoLance(r, titularesDoResultado(r, s.lado), s.lado, s.indice, i)] ?? 'a Base') : '');
  const de = (s: SlotRef | undefined) => (n(s) === 'a Base' ? 'da Base' : `de ${n(s)}`);
  const inicio = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const driblou = l.drible && l.marcador ? `, depois de driblar ${n(l.marcador) === 'a Base' ? 'o zagueiro da Base' : n(l.marcador)}` : '';
  if (l.bolaParada === 'ESCANTEIO') {
    switch (l.tipo) {
      case 'GOL':
        return `Gol de cabeça ${de(l.finalizador)}, escanteio cobrado ${n(l.criador) === 'a Base' ? 'pela Base' : `por ${n(l.criador)}`}`;
      case 'DEFESA':
        return inicio(`escanteio: ${n(l.defensor)} defende a cabeçada ${de(l.finalizador)}`);
      case 'FORA':
        return inicio(`escanteio: ${n(l.finalizador)} cabeceia para fora`);
      default:
        return inicio(`escanteio: ${n(l.defensor)} afasta de cabeça`);
    }
  }
  // Temporada 2 (ADR-0024): a falta e as cobranças. Partidas da T1 nunca têm esses lances.
  if (l.tipo === 'FALTA' && l.falta) {
    const onde = l.falta.local === 'AREA' ? 'na área: pênalti' : l.falta.local === 'ENTRADA' ? 'na entrada da área' : 'no meio do caminho';
    const cartao = l.falta.cartao === 'VERMELHO' ? (l.falta.segundoAmarelo ? ', segundo amarelo e expulsão' : ', vermelho direto') : l.falta.cartao === 'AMARELO' ? ', cartão amarelo' : '';
    const vitima = n(l.finalizador ?? l.criador);
    return inicio(`falta ${de(l.falta.autor)} ${vitima === 'a Base' ? 'na Base' : `em ${vitima}`} ${onde}${cartao}`);
  }
  if (l.bolaParada === 'PENALTI') {
    const canto = l.canto ? ` (bateu no canto ${l.canto.cobrador === 'ESQUERDA' ? 'esquerdo' : l.canto.cobrador === 'DIREITA' ? 'direito' : 'do meio'})` : '';
    if (l.tipo === 'GOL') return `Gol de pênalti ${de(l.finalizador)}${canto}`;
    if (l.tipo === 'DEFESA') return inicio(`${n(l.defensor)} pega o pênalti ${de(l.finalizador)}${canto}`);
    return inicio(`${n(l.finalizador)} manda o pênalti para fora`);
  }
  if (l.bolaParada === 'FALTA_DIRETA') {
    if (l.tipo === 'GOL') return `Gol de falta ${de(l.finalizador)}, por cima da barreira`;
    if (l.tipo === 'BLOQUEIO' || l.barreira) return inicio(`a barreira para a cobrança ${de(l.finalizador)}`);
    if (l.tipo === 'DEFESA') return inicio(`${n(l.defensor)} defende a cobrança de falta ${de(l.finalizador)}`);
    return inicio(`${n(l.finalizador)} cobra a falta para fora`);
  }
  if (l.bolaParada === 'FALTA_CRUZADA' || l.bolaParada === 'FALTA_CURTA') {
    const jogada = l.bolaParada === 'FALTA_CRUZADA' ? `falta cruzada ${n(l.criador) === 'a Base' ? 'pela Base' : `por ${n(l.criador)}`}` : `falta ensaiada, toque curto ${de(l.criador)}`;
    if (l.tipo === 'GOL') return `Gol ${de(l.finalizador)} na ${jogada}`;
    if (l.tipo === 'DEFESA') return inicio(`${jogada}: ${n(l.defensor)} defende o chute ${de(l.finalizador)}`);
    if (l.tipo === 'FORA') return inicio(`${jogada}: ${n(l.finalizador)} manda para fora`);
    return inicio(`${jogada}: ${n(l.defensor)} corta`);
  }
  // Rebote (ADR-0094 e 0225): quem chutou antes não deu passe.
  if (l.rebote) {
    if (l.tipo === 'GOL') return `Gol ${de(l.finalizador)} no rebote`;
    if (l.tipo === 'DEFESA') return inicio(`rebote: ${n(l.defensor)} defende o chute ${de(l.finalizador)}`);
    if (l.tipo === 'FORA') return inicio(`rebote: ${n(l.finalizador)} manda ${l.trave ? 'na trave' : 'para fora'}`);
    return inicio(`${n(l.defensor)} afasta o rebote`);
  }
  const doLateral = l.bolaParada === 'LATERAL' ? ' (começou num lateral)' : l.contraAtaque ? (l.contraAtaque.recomposto ? ' (contra-ataque)' : ' (contra-ataque com a defesa aberta)') : '';
  switch (l.tipo) {
    case 'GOL':
      return (n(l.criador) !== n(l.finalizador) || n(l.criador) === 'a Base' ? `Gol ${de(l.finalizador)}, passe ${de(l.criador)}` : `Gol ${de(l.finalizador)}`) + driblou + doLateral;
    case 'DEFESA':
      return inicio(`${n(l.defensor)} defende o chute ${de(l.finalizador)}`) + driblou;
    case 'FORA':
      return inicio(`${n(l.finalizador)} manda para fora`) + driblou;
    case 'BLOQUEIO':
      return inicio(`${n(l.defensor)} bloqueia o chute ${de(l.finalizador)}`);
    case 'DESARME':
      return l.drible && l.finalizador
        ? inicio(`${n(l.finalizador)} tenta o drible e ${n(l.defensor)} desarma`)
        : inicio(`${n(l.defensor)} desarma ${n(l.criador)}`);
    default:
      return '';
  }
}
