/** Página da prévia da Loja da T5: os Itens no boneco, o Técnico na beira do campo e as comemorações. */
import { IDENTIDADE, ITEM_POR_CODIGO, PRECO_DO_ITEM, type ItensEquipados, type TimeId } from '@liga/shared';
import { cenario } from '../../src/cenario.js';
import { COLUNAS, LINHAS, Pincel } from '../../src/pixel.js';
import { COR_DO_EFEITO } from '../../src/comemoracoesT4.js';
import { CAIXA_DA_T5, QUADROS_DA_T5, type ComemoracaoDaT5 } from '../../src/comemoracoesT5.js';
import { quadroDaComemoracao, sprite, vestir, type Pose, type Visual } from '../../src/sprites.js';
import { desenharBeira, desenharTecnicos, spriteDoTecnico } from '../../src/tecnico.js';
import { desenharQuadro } from '../../src/desenho.js';

const F = "'Jersey 10'";
const base = (t: TimeId, pele: string, cabelo: string, extra: Partial<Visual> = {}): Visual => ({ camisa: IDENTIDADE[t].primaria, detalhe: IDENTIDADE[t].secundaria, calcao: IDENTIDADE[t].secundaria, meiao: IDENTIDADE[t].primaria, pele, cabelo, ...extra });
const JOGADORES: Visual[] = [base('ONC', '#C68642', '#1E1410'), base('CAP', '#F1C9A5', '#7A4A1E', { boneco: 'FEMININO', penteado: 'RABO' as never }), base('SUC', '#6B4226', '#15110E'), base('ARA', '#E0A878', '#C98B2B')];
const texto = (c: CanvasRenderingContext2D, t: string, x: number, y: number, tam: number, cor = '#efe8d6', alinhar: CanvasTextAlign = 'center') => { c.font = `${tam}px ${F}`; c.fillStyle = cor; c.textAlign = alinhar; c.fillText(t, x, y); };
const fundo = (c: CanvasRenderingContext2D, w: number, h: number, titulo: string) => { c.canvas.width = w; c.canvas.height = h; c.imageSmoothingEnabled = false; c.fillStyle = '#132a1c'; c.fillRect(0, 0, w, h); texto(c, titulo, 48, 78, 64, '#f2b705', 'left'); };
const placa = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cor = '#4d8a35') => { c.fillStyle = '#20140b'; c.fillRect(x, y, w, h); c.fillStyle = cor; c.fillRect(x + 5, y + 5, w - 10, h - 10); };

function itens(c: CanvasRenderingContext2D) {
  const L: [string, string][] = [['ROSTO_OCULOS', 'só em janeiro'], ['ROSTO_PROTETOR', 'só em janeiro'], ['CHAPEU_PESCADOR', 'só em janeiro'], ['FAIXA_T5', 'só na T5'], ['CHAPEU_COROA', 'Conquista: 3 Títulos']];
  const POSES: Pose[] = ['FRENTE_PARADO', 'LADO_CORRE_A', 'COSTAS_PARADO', 'FRENTE_COMEMORA'];
  fundo(c, 1240, 130 + L.length * 260, 'Loja da T5: Itens do Jogador');
  L.forEach(([codigo, nota], k) => {
    const item = ITEM_POR_CODIGO.get(codigo)!;
    const y = 120 + k * 260;
    placa(c, 40, y, 1160, 240);
    texto(c, item.nome, 70, y + 100, 46, '#ffffff', 'left');
    texto(c, `${PRECO_DO_ITEM[item.raridade]} Moedas`, 70, y + 150, 36, '#f2d35a', 'left');
    texto(c, nota, 70, y + 190, 30, '#dfe9d0', 'left');
    POSES.forEach((p, i) => c.drawImage(sprite(p, { ...JOGADORES[(i + k) % 4]!, ...vestir({ [item.encaixe]: codigo } as ItensEquipados, false) }) as CanvasImageSource, 480 + i * 176, y + 16, 156, 208));
  });
}
function tecnico(c: CanvasRenderingContext2D) {
  fundo(c, 1240, 900, 'Loja da T5: Itens do Técnico');
  const cena = document.createElement('canvas');
  (['BEIRA_GUARDA_SOL', 'BEIRA_COOLER'] as const).forEach((codigo, k) => {
    const item = ITEM_POR_CODIGO.get(codigo)!;
    const x = 40 + k * 600;
    texto(c, item.nome, x, 160, 48, '#ffffff', 'left');
    texto(c, `${PRECO_DO_ITEM[item.raridade]} Moedas`, x, 200, 36, '#f2d35a', 'left');
    placa(c, x + 400, 120, 150, 120, '#f3e6c9');
    c.save(); c.translate(x + 410, 130); desenharBeira(c, item.estilo as never, 130, 100); c.restore();
    const px = 8;
    cena.width = COLUNAS * px; cena.height = LINHAS * px;
    const g = cena.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(cenario() as CanvasImageSource, 0, 0, cena.width, cena.height);
    const pin = new Pincel(g);
    desenharTecnicos(pin, { t: 0, t2: {}, destaque: null } as never, { mandante: 'ONC', visitante: 'CAP' }, { mandante: { nome: '@tecnico_um', itens: { BEIRA: codigo } }, visitante: { nome: '@tecnico_dois', itens: { BEIRA: codigo } } }, 1.5);
    const alto = 70;
    const y0 = 278;
    c.drawImage(cena, 0, y0 * px, 33 * px, alto * px, x, 260, 33 * px, alto * px);
    c.drawImage(cena, (COLUNAS - 33) * px, y0 * px, 33 * px, alto * px, x + 33 * px + 16, 260, 33 * px, alto * px);
  });
}
/** Quem mostra cada comemoração. */
const DE_QUEM: Partial<Record<ComemoracaoDaT5, number>> = { SURFE: 0, SELFIE: 1, FRIO: 3, MEDITACAO: 2 };
const COMEMORA: ComemoracaoDaT5[] = ['SURFE', 'SELFIE', 'FRIO', 'MEDITACAO'];
function comemoracao(c: CanvasRenderingContext2D, qual: ComemoracaoDaT5, f: number, v: Visual, x: number, y: number, s: number) {
  const q = quadroDaComemoracao(qual, f);
  const pintar = (ps: typeof q.efeito extends undefined ? never : NonNullable<typeof q.efeito>['frente']) => { for (const [px, py, cor] of ps) { c.fillStyle = COR_DO_EFEITO[cor]!; c.fillRect(x + px * s, y + (py - q.pulo) * s, s, s); } };
  pintar(q.efeito!.atras);
  c.drawImage(sprite(q.pose, v) as CanvasImageSource, x, y - q.pulo * s, 12 * s, 16 * s);
  pintar(q.efeito!.frente);
}
const preco = (k: ComemoracaoDaT5) => { const i = ITEM_POR_CODIGO.get(`COMEMORACAO_${k}`)!; return `${i.raridade === 'EPICO' ? 'Épica' : 'Rara'} · ${PRECO_DO_ITEM[i.raridade]} Moedas`; };
/** Os 6 quadros de cada uma. */
function comemoracoes(c: CanvasRenderingContext2D) {
  fundo(c, 1880, 130 + 4 * 340, 'Comemorações da T5: os 6 quadros');
  COMEMORA.forEach((k, i) => {
    const y = 115 + i * 340;
    texto(c, `${ITEM_POR_CODIGO.get(`COMEMORACAO_${k}`)!.nome}  ·  ${preco(k)}`, 40, y + 34, 40, '#ffffff', 'left');
    const b = CAIXA_DA_T5[k];
    for (let n = 0; n < 6; n++) {
      const x = 40 + n * 302;
      placa(c, x, y + 50, 292, 270);
      c.save(); c.beginPath(); c.rect(x + 5, y + 55, 282, 260); c.clip();
      comemoracao(c, k, (n + 0.5) / 6, JOGADORES[DE_QUEM[k]!]!, x + 146 - Math.round((b.x + b.w / 2) * 8), y + 188 - Math.round((b.y + b.h / 2) * 8), 8);
      c.restore();
    }
  });
}
/** Um quadro do vídeo: as quatro em loop, na velocidade do jogo e com uma pausa. */
function animacao(c: CanvasRenderingContext2D, t: number) {
  if (c.canvas.width !== 1080) { c.canvas.width = 1080; c.canvas.height = 1080; }
  c.imageSmoothingEnabled = false;
  c.fillStyle = '#132a1c'; c.fillRect(0, 0, 1080, 1080);
  COMEMORA.forEach((k, i) => {
    const x = 20 + (i % 2) * 525;
    const y = 20 + Math.floor(i / 2) * 525;
    placa(c, x, y, 515, 515);
    const b = CAIXA_DA_T5[k];
    const s = 14;
    c.save(); c.beginPath(); c.rect(x + 5, y + 5, 505, 505); c.clip();
    comemoracao(c, k, Math.min(0.999, (t % 1.5) / 1.2), JOGADORES[DE_QUEM[k]!]!, x + 257 - Math.round((b.x + b.w / 2) * s), y + 300 - Math.round((b.y + b.h / 2) * s), s);
    c.restore();
    texto(c, ITEM_POR_CODIGO.get(`COMEMORACAO_${k}`)!.nome, x + 257, y + 56, 46, '#ffffff');
    texto(c, preco(k), x + 257, y + 92, 30, '#f2d35a');
  });
}
Object.assign(globalThis, { itens, tecnico, comemoracoes, animacao, QUADROS_DA_T5, spriteDoTecnico, desenharQuadro });
