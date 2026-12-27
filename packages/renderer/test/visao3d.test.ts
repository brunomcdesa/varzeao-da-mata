import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { IDENTIDADE, ITENS, habilidadesDoPerfil, habilidadesDoPerfilT4, posicoesDaFormacaoT4, type Escalacao, type EscalacaoPublica, type Posicao, type TimeId } from '@liga/shared';
import { simularPartida, simularPartidaT4, type LanceT4, type ResultadoPartida } from '@liga/sim';
import { Timeline } from '../src/timeline.js';
import { timelineDaPartida } from '../src/partidaPublica.js';
import { nomesNaTela } from '../src/porCimaDo3D.js';
import { lugarDoLetreiroDoGol } from '../src/desenho.js';
import { LINHAS } from '../src/pixel.js';
import { cameraEm, noPalco, palcoDoGol, viradas } from '../src/visao3d/camera.js';
import { MAX_POR_FORMA, pecasDaComemoracao } from '../src/visao3d/aderecos.js';
import { COMEMORA, comemorarOGol, type ComemoracaoEm3D } from '../src/visao3d/comemoracoes.js';
import { cenaDaDisputa } from '../src/visao3d/disputa.js';
import { chavesDaDefesa, chutesNoGol, daMaoParaABola, lugarDaDefesa, montarDefesa, subidaDaBola } from '../src/visao3d/defesas.js';
import { Duelos } from '../src/visao3d/duelos.js';
import { Passos, TORNOZELO, dobrar, marcha } from '../src/visao3d/passos.js';
import { CORPO, foraDaArea, semEncostar } from '../src/visao3d/separar.js';
import { pecasDoTecnico, poseDoTecnico } from '../src/visao3d/tecnico.js';
import { F_CHUTE_PENALTI, instanteDaCobranca } from '../src/penaltis.js';
import { visualDoTecnico } from '../src/tecnico.js';
import { LARGURA, mundoX, mundoZ } from '../src/visao3d/medidas.js';
import { Gestos, correr, jeitoDe, poseDoGesto } from '../src/visao3d/gestos.js';
import { Ritmo } from '../src/visao3d/ritmo.js';
import { GRAVA, PASSA, aberturaDoRepeteco, pontoDoRepeteco } from '../src/visao3d/repeteco.js';

const ORDEM: Posicao[] = ['GOL', 'ZAG', 'ZAG', 'MEI', 'MEI', 'ATA', 'ATA'];
const pub = (time: TimeId, ovr: number): EscalacaoPublica =>
  ({ time, jogadores: ORDEM.map((posicao, i) => ({ lugar: i, jogadorId: `${time}-${i}`, posicao, ovr, habilidades: habilidadesDoPerfil(posicao, ovr) })) }) as unknown as EscalacaoPublica;
const partida = (seed: number) => {
  const escalacoes = { mandante: pub('PRE', 74), visitante: pub('JAC', 70) };
  const lado = (l: 'mandante' | 'visitante') => ({ time: escalacoes[l].time, jogadores: escalacoes[l].jogadores as never });
  return timelineDaPartida({ resultado: simularPartida({ mandante: lado('mandante'), visitante: lado('visitante'), seed, fase: 'LIGA' }), escalacoes })!;
};
const tls = [1, 2, 3].map(partida);

/** Partidas de onze da T5. */
const esc = (time: TimeId) => ({ time, jogadores: posicoesDaFormacaoT4('4-4-2').map((posicao, i) => ({ jogadorId: `${time}${i}`, posicao, ovr: 70, habilidades: habilidadesDoPerfilT4(posicao, 70) })) });
const jogo = (seed: number) => {
  const e = { mandante: esc('ONC'), visitante: esc('CAP') };
  const r = simularPartidaT4({ ...e, seed, fase: 'LIGA', formacao: { mandante: '4-4-2', visitante: '4-4-2' }, postura: { mandante: 'OFENSIVA', visitante: 'EQUILIBRADA' }, juiz: 'NORMAL', regrasT5: true, t5: true });
  return new Timeline(r as unknown as ResultadoPartida, e as unknown as Record<'mandante' | 'visitante', Escalacao>);
};
const jogos = [1, 2].map(jogo);

describe('Visão 3D: câmera', () => {
  it('nunca corta: entre dois quadros a câmera anda pouco, mesmo quando o ataque muda de lado', () => {
    for (const tl of tls) {
      expect(viradas(tl).length).toBeGreaterThan(1);
      let antes = cameraEm(tl, 0, { semMovimento: false });
      let maior = 0;
      for (let t = 2 / 3; t <= tl.duracaoDoJogo; t += 2 / 3) {
        const c = cameraEm(tl, t);
        for (const n of [...c.pos, ...c.alvo, c.sobe]) expect(Number.isFinite(n)).toBe(true);
        maior = Math.max(maior, Math.hypot(...c.pos.map((x, i) => x - antes.pos[i]!)));
        antes = c;
      }
      expect(maior).toBeLessThan(2);
    }
  });

  it('a bola fica no quadro, e a câmera fecha no drible e abre quando a bola viaja', () => {
    const lente = new PerspectiveCamera(46, 9 / 16, 1, 125);
    let [dentro, total] = [0, 0];
    for (const tl of [...tls, ...jogos]) {
      for (let t = 0; t <= tl.duracaoDoJogo; t += 7) {
        if (tl.estado(t).pausa || tl.janelas.some((j) => j.lance.tipo === 'GOL' && t > j.resolucao && t < j.resolucao + 90)) continue;
        const c = cameraEm(tl, t);
        lente.position.set(...c.pos);
        lente.lookAt(...c.alvo);
        lente.updateMatrixWorld();
        const { pos } = tl.bolaNoInstante(t);
        const p = new Vector3(mundoX(pos), 0.3, mundoZ(pos)).project(lente);
        total++;
        if (Math.abs(p.x) < 1 && Math.abs(p.y) < 1) dentro++;
      }
    }
    expect(dentro / total).toBeGreaterThan(0.97);
    const longe = (tl: Timeline, t: number) => {
      const c = cameraEm(tl, t);
      return Math.hypot(...c.pos.map((x, i) => x - c.alvo[i]!));
    };
    const tl = jogos.find((x) => x.dribles.length)!;
    const media = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
    const sempre = media(Array.from({ length: 200 }, (_, k) => longe(tl, (k / 200) * tl.duracaoDoJogo)));
    expect(media(tl.dribles.map((d) => longe(tl, d.t)))).toBeLessThan(sempre * 0.85);
  });

  it('quem pede menos movimento não tem aproximação no gol', () => {
    const tl = tls.find((x) => x.janelas.some((j) => j.lance.tipo === 'GOL'))!;
    const j = tl.janelas.find((x) => x.lance.tipo === 'GOL')!;
    const dist = (semMovimento: boolean) => {
      const c = cameraEm(tl, j.resolucao + 10, { semMovimento });
      return Math.hypot(...c.pos.map((x, i) => x - c.alvo[i]!));
    };
    expect(dist(true)).toBeGreaterThan(dist(false));
  });
});

describe('Visão 3D: gestos', () => {
  it('o goleiro só voa depois de a bola sair do pé de quem chuta', () => {
    let voos = 0;
    for (const tl of tls) {
      const acoes = tl.acoesPerto(tl.duracaoDoJogo / 2, tl.duracaoDoJogo);
      for (const a of acoes) {
        if (a.acao !== 'MERGULHO' || tl.escalacoes[a.slot.lado].jogadores[a.slot.indice]?.posicao !== 'GOL') continue;
        const chute = acoes.find((x) => x.acao === 'CHUTE' && x.slot.lado !== a.slot.lado && x.sai !== undefined && Math.abs(x.sai - a.inicio) < 20);
        const g = new Gestos(tl).em(a.fim).get(`${a.slot.lado}${a.slot.indice}`);
        if (!chute || g?.tipo !== 'DEFESA') continue;
        voos++;
        expect(g.contato).toBeGreaterThanOrEqual(chute.sai!);
        expect(Math.abs(g.lado)).toBe(1);
        expect(poseDoGesto(g, g.contato)?.peso).toBe(1);
      }
    }
    expect(voos).toBeGreaterThan(0);
  });
});

describe('Visão 3D: ritmo', () => {
  const rodar = (r: Ritmo, ms: number, n: number) => Array.from({ length: n }, () => r.quadro(ms)).filter(Boolean);
  it('a 30 quadros por segundo fica como está', () => {
    const r = new Ritmo();
    expect(rodar(r, 33, 600)).toEqual([]);
    expect(r.qualidade).toBe('ALTA');
  });
  it('travando, baixa um degrau por vez e depois volta ao 2D', () => {
    expect(rodar(new Ritmo(), 80, 330)).toEqual(['BAIXOU', 'BAIXOU', 'DESISTE']);
  });
  it('aba escondida não conta como lentidão', () => {
    const r = new Ritmo();
    for (let i = 0; i < 400; i++) expect(r.quadro(i % 50 === 49 ? 5000 : 80)).toBeNull();
  });
});

describe('Visão 3D: nomes', () => {
  const tl = tls[0]!;
  const e = tl.estado(tl.janelas[0]!.inicio + 5);
  it('separados, aparecem todos; ao longe, menores', () => {
    const nomes = nomesNaTela(e, (p) => ({ x: 0, y: e.jogadores.indexOf(p as never) / 20, escala: 0.8, visivel: true }), () => 3);
    expect(nomes.length).toBe(e.jogadores.length);
    expect(nomes[0]!.tamanho).toBeLessThan(6.5);
  });
  it('quando se cruzam, fica o de quem está mais perto da bola, ou o de quem é seguido', () => {
    const juntos = () => ({ x: 0.5, y: 0.5, escala: 1, visivel: true });
    const d = (j: (typeof e.jogadores)[number]) => Math.hypot((j.pos.x - e.bola.x) * 0.585, j.pos.y - e.bola.y);
    const perto = [...e.jogadores].sort((a, b) => d(a) - d(b));
    expect(nomesNaTela(e, juntos, () => 3).map((n) => n.j)).toEqual([perto[0]]);
    expect(nomesNaTela(e, juntos, () => 3, perto.at(-1)).map((n) => n.j)).toEqual([perto.at(-1)]);
  });
});

const TODAS: ComemoracaoEm3D[] = ['AVIAOZINHO', 'MORTAL', 'JOELHADA', 'DANCINHA', 'CORACAO', 'SILENCIO', 'CONTINENCIA', 'ARQUEIRO', 'PRESENTE', 'BICHO', 'SURFE', 'SELFIE', 'FRIO', 'MEDITACAO', 'TROVAO', 'ROBO', 'BOXE', 'PEIXINHO'];

describe('Visão 3D: comemorações', () => {
  it('toda Comemoração da Loja, e o bicho de todo Time, tem pose própria, sempre com números válidos', () => {
    const casos = [...TODAS.map((c) => [c, 'JAC'] as const), ...(Object.keys(IDENTIDADE) as TimeId[]).map((x) => ['BICHO', x] as const)];
    for (const [c, time] of casos) {
      const semItem = JSON.stringify(comemorarOGol(undefined, 1.7, time, 0));
      expect(JSON.stringify(comemorarOGol(c, 1.7, time, 0)), `${c} ${time}`).not.toBe(semItem);
      for (let s = 0; s < 4; s += 1 / 30) for (const [k, n] of Object.entries(comemorarOGol(c, s, time, 0))) expect(Number.isFinite(n), `${c} ${time} ${k} ${s}`).toBe(true);
    }
  });

  it('os objetos só aparecem durante a comemoração, com números válidos e cabendo na conta', () => {
    const casos = [...TODAS.map((c) => [c, 'JAC'] as const), ...(Object.keys(IDENTIDADE) as TimeId[]).map((x) => ['BICHO', x] as const)];
    for (const [c, time] of casos) {
      let algum = false;
      for (let s = COMEMORA.de; s < COMEMORA.ate; s += 1 / 30) {
        const porForma = new Map<string, number>();
        for (const p of pecasDaComemoracao(c, s, time)) {
          algum = true;
          porForma.set(p.forma, (porForma.get(p.forma) ?? 0) + 1);
          expect([...p.p, ...p.e, ...(p.g ?? [])].every(Number.isFinite), `${c} ${time} ${s}`).toBe(true);
        }
        for (const [forma, n] of porForma) expect(n, `${c} ${time} ${forma}`).toBeLessThanOrEqual(MAX_POR_FORMA);
      }
      // Pedir silêncio é só o gesto.
      expect(algum, `${c} ${time}`).toBe(c !== 'SILENCIO');
      expect(pecasDaComemoracao(c, 0.1, time)).toEqual([]);
      expect(pecasDaComemoracao(c, COMEMORA.ate + 0.1, time)).toEqual([]);
    }
    expect(pecasDaComemoracao(undefined, 1.5, 'JAC')).toEqual([]);
  });

  it('quem marcou fica no palco durante a comemoração e fica acima da faixa do gol', () => {
    let gols = 0;
    for (const tl of tls)
      for (const j of tl.janelas) {
        if (j.lance.tipo !== 'GOL') continue;
        const palco = palcoDoGol(tl, j)!;
        expect(palco.volta).toBeGreaterThan(1.5);
        const seguinte = tl.janelas.find((x) => x.resolucao > j.resolucao);
        if (palco.volta < 3.6 || (seguinte && seguinte.inicio < j.resolucao + 100)) continue;
        gols++;
        expect(noPalco(palco, 1.2)).toBeGreaterThan(0.95);
        const c = cameraEm(tl, j.resolucao + 1.6 * 20);
        const cam = new PerspectiveCamera(46, 9 / 16, 1, 125);
        cam.position.set(...c.pos);
        cam.lookAt(...c.alvo);
        if (c.sobe > 0) cam.setViewOffset(9, 16, 0, 16 * c.sobe, 9, 16);
        cam.updateMatrixWorld();
        const [x, z] = [mundoX(palco.pos), mundoZ(palco.pos)];
        const y = (alto: number) => (1 - (new Vector3(x, alto, z).project(cam).y + 1) / 2) * LINHAS;
        expect(y(0), `pé em ${j.resolucao}`).toBeLessThan(lugarDoLetreiroDoGol(true).faixa);
        expect(y(1.8), `cabeça em ${j.resolucao}`).toBeGreaterThan(44);
      }
    expect(gols).toBeGreaterThan(0);
  });
});

describe('Visão 3D: jogo da T5 (jogada em passos)', () => {
  it('quem dribla na construção ginga ou faz um drible desenhado, e quem recebe domina a bola', () => {
    const conta = { GINGA: 0, DOMINIO: 0 };
    let [dribles, desenhados] = [0, 0];
    for (const tl of jogos) {
      desenhados += tl.dribles.length;
      const gestos = new Gestos(tl);
      const vistos = new Set<string>();
      dribles += tl.janelas.flatMap((j) => (j.lance as LanceT4).passos ?? []).filter((p) => p.tipo === 'DRIBLE' && p.ok).length;
      for (let t = 0; t < tl.duracaoDoJogo; t += 3) for (const [k, g] of gestos.em(t)) {
        if ((g.tipo !== 'GINGA' && g.tipo !== 'DOMINIO') || vistos.has(`${k}${g.contato}`)) continue;
        vistos.add(`${k}${g.contato}`);
        conta[g.tipo]++;
      }
    }
    expect(dribles).toBeGreaterThan(0);
    expect(conta.GINGA + desenhados).toBeGreaterThanOrEqual(dribles * 0.8);
    expect(conta.DOMINIO).toBeGreaterThan(10);
  });

  it('a câmera não fica virando a cada bola roubada', () => {
    for (const tl of jogos) {
      const v = viradas(tl);
      for (let i = 2; i < v.length; i++) expect((v[i]!.de - v[i - 1]!.de) / 20).toBeGreaterThan(3);
      const trocas = tl.janelas.filter((j, i) => i > 0 && j.lance.ataque !== tl.janelas[i - 1]!.lance.ataque).length;
      expect(v.length).toBeLessThan(trocas);
    }
  });
});

describe('Visão 3D: disputa de pênaltis', () => {
  const resultado = (() => {
    for (let seed = 1; seed < 300; seed++) {
      const lado = (time: TimeId) => ({ time, jogadores: pub(time, 72).jogadores as never });
      const r = simularPartida({ mandante: lado('PRE'), visitante: lado('JAC'), seed, fase: 'MATA_MATA' });
      if (r.penaltis) return r;
    }
    throw new Error('nenhuma Partida foi para os pênaltis');
  })();
  const tl = timelineDaPartida({ resultado, escalacoes: { mandante: pub('PRE', 72), visitante: pub('JAC', 72) } })!;
  const d = tl.disputa!;
  const cena = cenaDaDisputa(tl);

  it('ninguém pula de lugar, do apito final até a festa, e a câmera não corta', () => {
    let antes: ReturnType<typeof cena.estado> | null = null;
    let cam = cameraEm(tl, tl.duracaoDoJogo);
    for (let t = tl.duracaoDoJogo + 2 / 3; t <= d.fim; t += 2 / 3) {
      const e = cena.estado(tl.estado(t), t);
      const c = cameraEm(tl, t);
      for (const n of [...c.pos, ...c.alvo, c.sobe, e.bola.x, e.bola.y]) expect(Number.isFinite(n)).toBe(true);
      expect(Math.hypot(...c.pos.map((x, i) => x - cam.pos[i]!))).toBeLessThan(2);
      cam = c;
      if (antes) for (const [i, j] of e.jogadores.entries()) {
        const a = antes.jogadores[i]!;
        expect(Math.hypot(mundoX(j.pos) - mundoX(a.pos), mundoZ(j.pos) - mundoZ(a.pos)), `${j.slot.lado}${j.slot.indice} em ${t}`).toBeLessThan(0.9);
      }
      antes = e;
    }
  });

  it('em cada cobrança, quem cobra está na bola e o goleiro da vez está no gol', () => {
    d.cobrancas.forEach((c, k) => {
      const t = instanteDaCobranca(d, k, F_CHUTE_PENALTI);
      const e = cena.estado(tl.estado(t), t);
      const de = (s: { lado: string; indice: number }) => e.jogadores.find((j) => j.slot.lado === s.lado && j.slot.indice === s.indice)!;
      expect(Math.hypot(mundoX(de(c.cobrador).pos) - mundoX(e.bola), mundoZ(de(c.cobrador).pos) - mundoZ(e.bola))).toBeLessThan(1.2);
      expect(Math.abs(mundoX(de(c.goleiro).pos))).toBeLessThan(1.5);
      expect(de(c.goleiro).pos.y).toBeLessThan(0.03);
      const g = cena.gestos(t);
      expect(g.get(`${c.cobrador.lado}${c.cobrador.indice}`)?.tipo).toBe('CHUTE');
      expect(g.get(`${c.goleiro.lado}${c.goleiro.indice}`)?.tipo).toBe('DEFESA');
      // Festeja quem converteu, ou o Time do goleiro quando a bola não entra.
      const f = cena.festa(instanteDaCobranca(d, k) + 1)!;
      expect(f.lado).toBe(c.convertida ? c.lado : c.goleiro.lado);
      expect(f.rede).toBe(c.convertida);
    });
    expect(cena.festa(d.fim)?.lado).toBe(resultado.vencedor);
  });
});

describe('Visão 3D: Técnico', () => {
  it('todo Item da Loja do Técnico aparece no boneco, com números válidos', () => {
    const cores = { camisa: '#111111', detalhe: '#222222', doTime: '#333333' };
    const desenho = (itens: Record<string, string>) => JSON.stringify([pecasDoTecnico(itens, cores, 'PARADO'), visualDoTecnico('PRE', { nome: 'x', itens })]);
    const sem = desenho({});
    const itens = ITENS.filter((i) => i.tecnico);
    expect(itens.length).toBeGreaterThan(8);
    for (const i of itens) {
      expect(desenho({ [i.encaixe]: i.codigo }), i.codigo).not.toBe(sem);
      for (const g of ['PARADO', 'VIBRA', 'MAOS_NA_CABECA', 'RECLAMA'] as const) {
        for (const p of pecasDoTecnico({ [i.encaixe]: i.codigo }, cores, g)) expect([...p.p, ...p.e, ...(p.g ?? [])].every(Number.isFinite)).toBe(true);
        expect(Object.values(poseDoTecnico(g, 1.3, true)).every(Number.isFinite)).toBe(true);
      }
    }
  });
});

describe('Visão 3D: ninguém dentro de ninguém', () => {
  it('o Juiz não tapa o goleiro, e anda sem pulo até a área', () => {
    let antes = foraDaArea(3, 10);
    for (let z = 10; z < 29; z += 0.1) {
      const p = foraDaArea(3, z);
      expect(Math.hypot(p.x, p.z - 26.5)).toBeGreaterThan(3.5);
      expect(Math.hypot(p.x - antes.x, p.z - antes.z)).toBeLessThan(0.4);
      antes = p;
    }
    expect(foraDaArea(3, 2)).toEqual({ x: 3, z: 2 });
  });

  it('abre espaço entre os bonecos, mais em volta da bola, e aos poucos', () => {
    const tl = tls[0]!;
    const t = tl.janelas[0]!.inicio;
    const e = tl.estado(t);
    const [a, b, c, d] = e.jogadores;
    const quadro = { ...e, bola: { x: 0.5, y: 0.5 }, jogadores: [{ ...a!, pos: { x: 0.5, y: 0.5 } }, { ...b!, pos: { x: 0.535, y: 0.5 } }, { ...c!, pos: { x: 0.2, y: 0.2 } }, { ...d!, pos: { x: 0.2, y: 0.205 } }] };
    const longe = (p: Float32Array, i: number, j: number) => Math.hypot(p[i * 2]! - p[j * 2]!, p[i * 2 + 1]! - p[j * 2 + 1]!);
    const p = semEncostar(quadro, new Map(), new Map(), 1);
    expect(longe(p, 0, 1)).toBeGreaterThan(CORPO + 0.6);
    expect(longe(p, 2, 3)).toBeGreaterThan(CORPO - 0.05);
    // Quem está com a bola quase não sai do lugar.
    expect(Math.hypot(p[0]! - mundoX({ x: 0.5, y: 0.5 }), p[1]!)).toBeLessThan(0.2);

    const separados = { ...quadro, jogadores: quadro.jogadores.map((j, i) => ({ ...j, pos: { x: 0.1 + i * 0.25, y: 0.5 } })) };
    const desvios = new Map<string, Float32Array>();
    semEncostar(separados, new Map(), desvios, 1);
    const q = semEncostar(quadro, new Map(), desvios, 0.1);
    expect(longe(q, 0, 1)).toBeLessThan(longe(p, 0, 1) * 0.75);
  });
});

describe('Visão 3D: defesas', () => {
  const finita = (p: object) => Object.values(p).every(Number.isFinite);
  const cena = (de: number, ate: number) => ({ bola: (t: number) => ({ x: 0.5 + ((ate / LARGURA) * (t - 0)) / 10, y: 0.2 - 0.0155 * t }), goleiro: () => ({ x: 0.5 + de / LARGURA, y: 0.045 }) });
  const chute = (alto: number, pega = true) => ({ sai: 0, chega: 10, alto, pega });

  it('a defesa segue a altura e a distância da bola, e se ele segurou', () => {
    const tipo = (alto: number, x: number, solta: number | null) => montarDefesa(chute(alto), cena(0, x), solta).defesa.tipo;
    expect(tipo(0.3, 0.2, 24)).toBe('JOELHO');
    expect(tipo(1.3, 0.2, 24)).toBe('PEITO');
    expect(tipo(2.4, 0.2, null)).toBe('POR_CIMA');
    expect(tipo(0.3, 1.2, null)).toBe('PE');
    expect(tipo(0.3, 2.4, 24)).toBe('RASTEIRA');
    expect(tipo(2, 2.4, null)).toBe('VOO');
    // Vencido, sai do lugar e nunca fica no caminho da bola, nem no gol no meio.
    for (const x of [-3.5, -2.4, -1, 0, 0.6, 1.8, 3]) {
      const v = montarDefesa(chute(2, false), cena(0, x), null).defesa;
      expect(v.toca).toBe(false);
      expect(Math.abs(v.alvo.x)).toBeGreaterThan(0.6);
      if (Math.abs(x) < 2.4) expect(Math.abs(v.alvo.x - x)).toBeGreaterThan(1);
    }
  });

  it('chaves em ordem e poses com números válidos, para os dois lados', () => {
    for (const alto of [0.3, 1.3, 2.4]) for (const x of [-2.4, -1.2, 0.1, 1.2, 2.4]) for (const solta of [null, 18, 28]) for (const pega of [true, false]) {
      const { defesa: d } = montarDefesa(chute(alto, pega), cena(0, x), pega ? solta : null);
      const k = chavesDaDefesa(d);
      k.forEach(([t, p], i) => {
        expect(finita(p)).toBe(true);
        if (i) expect(t).toBeGreaterThan(k[i - 1]![0]);
      });
      let antes = lugarDaDefesa(d, -1);
      for (let tau = -1; tau < 2.5; tau += 1 / 30) {
        const l = lugarDaDefesa(d, tau);
        expect(Math.abs(l.fica - antes.fica)).toBeLessThan(0.4);
        antes = l;
      }
      expect(lugarDaDefesa(d, 0)).toEqual({ fica: 1, sobe: 1 });
      expect(finita(daMaoParaABola(d))).toBe(true);
    }
  });

  it('na Partida, o toque é na hora em que a Timeline resolve, e a bola não pula de altura até lá', () => {
    let n = 0;
    for (const tl of tls) {
      const gestos = new Gestos(tl);
      for (const c of chutesNoGol(tl)) {
        for (let t = c.sai; t < c.chega; t += 0.25) expect(Math.abs(subidaDaBola(tl, t + 0.25) - subidaDaBola(tl, t))).toBeLessThan(0.6);
        if (c.gol) continue;
        const g = [...gestos.em(c.chega).values()].find((x) => x.defesa);
        expect(g?.contato).toBe(c.chega);
        expect(g!.defesa!.toca).toBe(true);
        n++;
      }
    }
    expect(n).toBeGreaterThan(5);
  });
});

describe('Visão 3D: duelos e cobranças', () => {
  const onde = (e: { jogadores: readonly { slot: { lado: string; indice: number }; pos: { x: number; y: number } }[] }, s: { lado: string; indice: number }) => e.jogadores.find((j) => j.slot.lado === s.lado && j.slot.indice === s.indice)!;
  it('quem passa com a bola abre espaço, e o marcador dá o bote', () => {
    let n = 0;
    for (const tl of jogos) {
      const duelos = new Duelos(tl);
      for (let k = 0; k < tl.duracaoDoJogo / 60; k++) for (const p of duelos.passagens(k * 60 + 30)) {
        const e = duelos.estado(tl.estado(p.t), p.t);
        const [a, b] = [onde(e, p.dono.slot).pos, onde(e, p.marcador.slot).pos];
        expect(Math.hypot(mundoX(a) - mundoX(b), mundoZ(a) - mundoZ(b)), `em ${p.t}`).toBeGreaterThan(1.3);
        expect(duelos.gestos(p.t, new Map()).get(`${p.marcador.slot.lado}${p.marcador.slot.indice}`)?.tipo).toBe('BOTE');
        n++;
      }
    }
    expect(n).toBeGreaterThan(5);
  });

  it('ninguém pula de lugar, e a linha do chute no gol fica livre', () => {
    for (const tl of jogos) {
      const duelos = new Duelos(tl);
      type Lugar = [number, number, number, number];
      let maior = { passo: 0, onde: '' };
      let antes = new Map<string, Lugar>();
      for (let t = 0; t < tl.duracaoDoJogo; t += 2 / 3) {
        const cru = tl.estado(t);
        const e = duelos.estado(cru, t);
        const agora = new Map<string, Lugar>();
        e.jogadores.forEach((j, i) => {
          const c = cru.jogadores[i]!;
          const d: Lugar = [mundoX(j.pos), mundoZ(j.pos), mundoX(c.pos), mundoZ(c.pos)];
          const chave = `${j.slot.lado}${j.slot.indice}${j.saindo ? 's' : ''}`;
          agora.set(chave, d);
          const a = antes.get(chave);
          // Num quadro, anda no máximo um pouco mais do que a Timeline já o faz andar.
          const passo = a ? Math.hypot(d[0] - a[0], d[1] - a[1]) - Math.hypot(d[2] - a[2], d[3] - a[3]) : 0;
          if (passo > maior.passo) maior = { passo, onde: `${chave} em ${t}` };
        });
        antes = agora;
      }
      expect(maior.passo, maior.onde).toBeLessThan(0.5);
      for (const c of chutesNoGol(tl)) {
        const meio = (c.sai + c.chega) / 2;
        const [a, b] = [tl.bolaNoInstante(c.sai).pos, tl.bolaNoInstante(c.chega).pos];
        const n = Math.hypot(mundoX(b) - mundoX(a), mundoZ(b) - mundoZ(a));
        for (const j of duelos.estado(tl.estado(meio), meio).jogadores) {
          if (j.posicao === 'GOL' || j.saindo) continue;
          const [x, z] = [mundoX(j.pos) - mundoX(a), mundoZ(j.pos) - mundoZ(a)];
          const ao = (x * (mundoX(b) - mundoX(a)) + z * (mundoZ(b) - mundoZ(a))) / n;
          if (ao < 2.2 || ao > n) continue;
          expect(Math.abs(x * (mundoZ(b) - mundoZ(a)) - z * (mundoX(b) - mundoX(a))) / n).toBeGreaterThan(0.9);
        }
      }
    }
  });

  it('no escanteio, quem cobra fica atrás da bola, de frente para a área', () => {
    let n = 0;
    for (const tl of jogos) for (const j of tl.janelas) {
      if (j.lance.bolaParada !== 'ESCANTEIO') continue;
      const duelos = new Duelos(tl);
      let sai = 0;
      for (let t = j.inicio; t < j.resolucao; t++) if (Math.abs(mundoX(tl.bolaNoInstante(t).pos)) > 16.9 && tl.bolaNoInstante(t).pos.y === tl.bolaNoInstante(t - 1).pos.y) sai = t;
      if (!sai) continue;
      const e = duelos.estado(tl.estado(sai - 2), sai - 2);
      const quem = [...e.jogadores].sort((a, b) => Math.hypot(a.pos.x - e.bola.x, a.pos.y - e.bola.y) - Math.hypot(b.pos.x - e.bola.x, b.pos.y - e.bola.y))[0]!;
      expect(Math.abs(mundoX(quem.pos))).toBeGreaterThan(Math.abs(mundoX(e.bola)));
      expect(Math.abs(mundoX(quem.olhar))).toBeLessThan(12);
      n++;
    }
    expect(n).toBeGreaterThan(0);
  });
});

describe('Visão 3D: corrida', () => {
  it('cada braço vai com a perna do outro lado, e a cabeça desfaz o giro dos ombros', () => {
    for (const v of [2, 6, 11]) {
      const esquerda = correr(-Math.PI / 2, v, 1);
      const direita = correr(Math.PI / 2, v, 1);
      // Perna para a frente é negativo; braço também.
      expect(esquerda.qE!).toBeLessThan(esquerda.qD!);
      expect(esquerda.oD!).toBeLessThan(esquerda.oE!);
      expect(direita.oE!).toBeLessThan(direita.oD!);
      expect(Math.sign(esquerda.ty!)).toBe(-Math.sign(direita.ty!));
      expect(Math.abs(esquerda.hy! + esquerda.ty! + esquerda.ry!)).toBeLessThan(0.12);
    }
    // Quanto mais rápido, mais amplo e mais inclinado.
    expect(correr(Math.PI / 2, 11, 1).oD!).toBeGreaterThan(correr(Math.PI / 2, 3, 1).oD!);
    expect(correr(0, 11, 1).tx!).toBeGreaterThan(correr(0, 3, 1).tx!);
  });

  it('cada um corre do seu jeito, sempre igual para o mesmo Jogador', () => {
    expect(jeitoDe(0.31)).toEqual(jeitoDe(0.31));
    expect(new Set([0.1, 0.3, 0.5, 0.7, 0.9].map((n) => JSON.stringify(jeitoDe(n)))).size).toBe(5);
  });
});

describe('Visão 3D: o gol de novo', () => {
  it('passa o lance inteiro para a frente, mais devagar que ele, e cabe na comemoração', () => {
    let antes = -Infinity;
    for (let s = PASSA.de; s <= PASSA.ate; s += 0.05) {
      const p = pontoDoRepeteco(s);
      expect(p).toBeGreaterThanOrEqual(antes);
      antes = p;
    }
    expect(pontoDoRepeteco(PASSA.de)).toBeCloseTo(GRAVA.de);
    expect(antes).toBeCloseTo(GRAVA.ate, 1);
    expect(PASSA.ate - PASSA.de).toBeGreaterThan((GRAVA.ate - GRAVA.de) * 1.3);
    expect(aberturaDoRepeteco(PASSA.de)).toBe(0);
    expect(aberturaDoRepeteco(2.2)).toBe(1);
    expect(aberturaDoRepeteco(PASSA.ate)).toBe(0);
  });
});

describe('Visão 3D: passos', () => {
  const DT = 1 / 30;
  it('o pé que pisou não sai do lugar até o próximo passo, em qualquer ritmo e direção', () => {
    for (const v of [0.8, 2, 5, 9, 15]) for (const rumo of [0, 1.2, Math.PI / 2, Math.PI]) {
      const p = new Passos();
      p.andar(0, 0, rumo, 0);
      const pisadas = [0, 0];
      let antes = p.pes.map((x) => ({ ...x }));
      for (let k = 0; k < 120; k++) {
        p.andar(0, k * DT * v, rumo, k ? DT : 0);
        p.pes.forEach((pe, i) => {
          const a = antes[i]!;
          if (pe.noChao && a.noChao) expect(Math.hypot(pe.px - a.px, pe.pz - a.pz)).toBe(0);
          if (pe.noChao && !a.noChao) pisadas[i]!++;
          // No chão, a perna ainda alcança o corpo.
          if (pe.noChao && k > 30) expect(Math.hypot(pe.px, pe.pz - k * DT * v)).toBeLessThan(0.95);
          expect(pe.y).toBeGreaterThanOrEqual(TORNOZELO);
        });
        antes = p.pes.map((x) => ({ ...x }));
      }
      // Os dois pés trabalham igual, no ritmo do quanto ele andou.
      expect(Math.abs(pisadas[0]! - pisadas[1]!)).toBeLessThanOrEqual(1);
      expect(pisadas[0]!).toBeGreaterThanOrEqual(1);
    }
    // Correndo há voo; andando, sempre um pé no chão.
    expect(marcha(1.5).apoio).toBeGreaterThan(0.5);
    expect(marcha(9).apoio).toBeLessThan(0.4);
  });

  it('parado não sapateia, e quem gira no lugar troca os pés', () => {
    const p = new Passos();
    p.andar(0, 0, 0, 0);
    for (let k = 0; k < 60; k++) p.andar(0, 0, 0, DT);
    expect(p.pes.every((x) => x.noChao && x.y === TORNOZELO)).toBe(true);
    let saiu = false;
    for (let k = 0; k < 60; k++) {
      p.andar(0, 0, 2.5, DT);
      saiu ||= p.pes.some((x) => !x.noChao);
    }
    expect(saiu).toBe(true);
    expect(p.pes.every((x) => x.noChao)).toBe(true);
    expect(p.pes[0].px).toBeCloseTo(-0.19 * Math.cos(2.5), 1);
  });

  it('a perna dobra até o pé chegar onde pisou', () => {
    for (const [x, y, z] of [[0, -0.85, 0], [0.1, -0.7, 0.4], [-0.15, -0.75, -0.35], [0.05, -0.45, 0.2]] as const) {
      const { q, r, j } = dobrar(x, y, z);
      expect(j).toBeGreaterThanOrEqual(0);
      const pe = new Vector3(0, -0.44, 0).applyAxisAngle(new Vector3(1, 0, 0), j).add(new Vector3(0, -0.47, 0)).applyAxisAngle(new Vector3(0, 0, 1), r).applyAxisAngle(new Vector3(1, 0, 0), q);
      expect(pe.distanceTo(new Vector3(x, y, z))).toBeLessThan(0.01);
    }
  });

  it('no chute, o pé de apoio está no chão', () => {
    let certos = 0;
    for (let n = 0; n < 20; n++) {
      const p = new Passos();
      const v = 3 + (n % 5);
      for (let k = 0; k <= 60 + n; k++) p.andar(0, k * DT * v, 0, k ? DT : 0, 0.19, k > 44 + n ? (60 + n - k) * DT : null);
      if (p.pes[0].noChao) certos++;
    }
    expect(certos).toBeGreaterThan(15);
  });
});
