/** Página da prévia do Intervalo e da Prorrogação (T6, ADR-0210): os quadros que a prévia salva. */
import { habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type FormacaoT4, type PosicaoT4, type TimeId } from '@liga/shared';
import { simularPartidaT4, type EscalacaoT4, type ResultadoPartida } from '@liga/sim';
import { desenharQuadroDoSite } from '../../src/efeitosDoSite.js';
import { Roteiro } from '../../src/roteiro.js';
import { Timeline } from '../../src/timeline.js';
import { desenharQuadroVideo } from '../../src/video.js';

const esc = (time: TimeId, f: FormacaoT4): EscalacaoT4 => ({
  time,
  jogadores: posicoesDaFormacaoT4(f).map((p, i) => ({ jogadorId: `${time}${i}`, posicao: p, ovr: 70, habilidades: habilidadesDoPerfilT4(p, 70) })),
  banco: (['ZAG', 'LAT', 'VOL', 'MEI', 'PON', 'ATA'] as PosicaoT4[]).map((p, i) => ({ jogadorId: `${time}b${i}`, posicao: p, ovr: 67, habilidades: habilidadesDoPerfilT4(p, 67) })),
});
const e = { mandante: esc('ONC', '4-3-3'), visitante: esc('CAP', '4-4-2') };
const jogar = (seed: number) =>
  simularPartidaT4({ ...e, seed, fase: 'MATA_MATA', formacao: { mandante: '4-3-3', visitante: '4-4-2' }, postura: { mandante: 'EQUILIBRADA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', escalaDoGanho: 0.5, intervalo: true }) as unknown as ResultadoPartida;
/** Um jogo decidido na Prorrogação, com gols no 1º tempo, Postura mudada e troca no Intervalo. */
let r = jogar(1);
for (let s = 1; s < 3000; s++) {
  r = jogar(s);
  const no1 = r.lances.filter((l) => l.tipo === 'GOL' && l.minuto <= 45).length;
  if (r.prorrogacao && !r.penaltis && no1 >= 2 && no1 <= 4 && (r.substituicoes ?? []).some((x) => x.minuto === 45) && r.posturaNoSegundoTempo!.mandante !== r.posturaNoSegundoTempo!.visitante) break;
}
const tl = new Timeline(r, e as unknown as Record<'mandante' | 'visitante', Escalacao>);
const roteiro = new Roteiro(tl);
const NOMES_DE = (t: string) => Array.from({ length: 17 }, (_, i) => `@${t}_${['ze', 'bia', 'caio', 'duda', 'enzo', 'gil', 'hugo', 'iara', 'joca', 'leo', 'malu', 'nando', 'otto', 'pepe', 'rafa', 'sol', 'tito'][i]}`);
const nomes = { mandante: NOMES_DE('onca'), visitante: NOMES_DE('capi') };
const o = { times: r.times, nomes, arroba: '@varzeaodamata' };
const [intervalo, prorrogacao, virada] = tl.pausas as [(typeof tl.pausas)[0], (typeof tl.pausas)[0], (typeof tl.pausas)[0]];
const meio = (p: { inicio: number; fim: number }) => (p.inicio + p.fim) / 2;
const noSite = { '1-primeiro-tempo': intervalo.inicio - 300, '2-intervalo': meio(intervalo), '3-volta-com-troca': intervalo.fim - 30, '4-segundo-tempo': intervalo.fim + 300, '5-vai-pra-prorrogacao': meio(prorrogacao), '6-prorrogacao': prorrogacao.fim + 400, '7-virada': virada.inicio + 20 } as Record<string, number>;
const seg = (tipo: string) => roteiro.segmentos.find((s) => s.tipo === 'PAUSA' && s.pausa!.tipo === tipo)!;
const fim = roteiro.segmentos.at(-1)!;
const noReels = { '8-reels-intervalo': seg('INTERVALO').fim - 0.5, '9-reels-fim': fim.fim - 1 } as Record<string, number>;
const g = globalThis as unknown as Record<string, unknown>;
g.NOMES = [...Object.keys(noSite), ...Object.keys(noReels)];
g.desenhar = (c: HTMLCanvasElement, nome: string) => {
  const ctx = c.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  if (nome in noSite) desenharQuadroDoSite(ctx, tl, noSite[nome]!, o);
  else desenharQuadroVideo(ctx, roteiro, noReels[nome]!, o as never);
};
