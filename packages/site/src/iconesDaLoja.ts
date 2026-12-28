/**
 * Ícones das peças da Loja (ADR-0101), em pixel como o resto do jogo. Peças de cor (chuteira,
 * munhequeira, faixa e luva) têm um desenho próprio na cor do Item; penteado e barba mostram a
 * cabeça do próprio boneco com a peça; a comemoração mostra o boneco no meio dela.
 */
import { ITEM_POR_CODIGO, type BeiraDaLoja, type Item, type TimeId } from '@liga/shared';
import { CAIXA_DA_T5, type ComemoracaoDaT5, desenharBeira, desenharPresente, quadroDaComemoracao, sprite, spriteDoTecnico, vestir, type Visual } from '@liga/renderer';

const CONTORNO = '#20140b';

/** K contorno, P cor do Item, L brilho da cor, W branco, . vazio. */
const DESENHOS: Record<string, string[]> = {
  CHUTEIRA: [
    '..KKKK......',
    '..KPPPKK....',
    '..KPLPPPKK..',
    '.KPPPPPPPPK.',
    'KPPPPPPPPPPK',
    'KKKKKKKKKKKK',
    '.K..K..K..K.',
  ],
  MUNHEQUEIRA: [
    '.KKKKKKKKKK.',
    'KPPPPPPPPPPK',
    'KPLLPPPPLLPK',
    'KPPPWWWWPPPK',
    'KPPPPPPPPPPK',
    '.KKKKKKKKKK.',
  ],
  FAIXA: [
    '..KKKKKKKK..',
    '.KPPLLPPPPK.',
    'KPKKKKKKKKPK',
    'KPK......KPK',
    'KPKKKKKKKKPK',
    '.KPPPPPPPPKK',
    '..KKKKKKKKPK',
    '.........KK.',
  ],
  LUVA: [
    '..K.K.K.K...',
    '.KPKPKPKPK..',
    '.KPKPKPKPK..',
    '.KPPPPPPPKK.',
    '.KPLPPPPPPPK',
    '.KPPPPPPPKK.',
    '..KWWWWWK...',
    '..KKKKKKK...',
  ],
  // Loja do Técnico (ADR-0111).
  BONE: [
    '....KKKK....',
    '..KKPPPPKK..',
    '.KPPPLLPPPK.',
    '.KPPPPPPPPK.',
    'KKKKKKKKKKK.',
    'KPPPPPPPPPPK',
    'KKKKKKKKKKKK',
  ],
  OCULOS: [
    'KKKKKKKKKKKK',
    'KLLPPKKLLPPK',
    'KPPPPKKPPPPK',
    '.KPPK..KPPK.',
    '..KK....KK..',
  ],
  PRANCHETA: [
    '...KKKKKK...',
    '.KKKLLLLKKK.',
    '.KPKKKKKKPK.',
    '.KPKWWWWKPK.',
    '.KPKWKKWKPK.',
    '.KPKWWWWKPK.',
    '.KPKWKWWKPK.',
    '.KPKKKKKKPK.',
    '.KPPPPPPPPK.',
    '.KKKKKKKKKK.',
  ],
  APITO: [
    '..K.........',
    '.KWK........',
    'K..WK.......',
    'K...WKKKKK..',
    '.K..KPPPPPKK',
    '..KKPLPPPPPK',
    '....KPPPPPKK',
    '.....KKKKK..',
  ],
  ROUPA: [
    '..KKKKKKKK..',
    '.KPPKWWKPPK.',
    'KPPPPWDPPPPK',
    'KPPPPWDPPPPK',
    'KPPPPPDPPPPK',
    'KPKPPPPPPKPK',
    'KPKPPPPPPKPK',
    'KKKKKKKKKKKK',
  ],
};

/** A faixa com a folha: os dois pixels do centro da frente (linha 1) na segunda cor. */
const comFolha = (grade: string[]) => grade.map((l, y) => (y === 1 ? `${l.slice(0, 5)}DD${l.slice(7)}` : l));

/** Clareia a cor do Item para o brilho do desenho. */
function clarear(hex: string, k = 0.35): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * k));
  return `rgb(${c.join(',')})`;
}

function desenharGrade(ctx: CanvasRenderingContext2D, grade: string[], cor: string, w: number, h: number, detalhe?: string): void {
  const px = Math.floor(Math.min(w / grade[0]!.length, h / grade.length));
  const x0 = Math.floor((w - grade[0]!.length * px) / 2);
  const y0 = Math.floor((h - grade.length * px) / 2);
  const cores: Record<string, string> = { K: CONTORNO, P: cor, L: clarear(cor), W: '#f3e6c9', D: detalhe ?? cor };
  grade.forEach((linha, y) =>
    [...linha].forEach((c, x) => {
      const f = cores[c];
      if (!f) return;
      ctx.fillStyle = f;
      ctx.fillRect(x0 + x * px, y0 + y * px, px, px);
    }),
  );
}

/** Momento da comemoração que melhor a resume parada. */
const PARADA: Record<string, number> = { AVIAOZINHO: 0.12, MORTAL: 0.45, JOELHADA: 0.6, DANCINHA: 0.2, CORACAO: 0.7, SILENCIO: 0.7, CONTINENCIA: 0.7, ARQUEIRO: 0.5, BICHO: 0.8, PRESENTE: 0.8, SURFE: 0.4, SELFIE: 0.9, FRIO: 0.3, MEDITACAO: 0.8, TROVAO: 0.95, ROBO: 0.4, BOXE: 0.6, PEIXINHO: 0.95 };

/** Desenha o ícone de uma peça. `base` é o boneco do dono (ou o de exemplo). */
/** Linhas do boneco que o ícone mostra, por Encaixe (T4, ADR-0154): cabeça, tronco ou pernas. */
const RECORTE: Partial<Record<Item['encaixe'], [number, number]>> = { CORTE: [0, 7], BARBA: [0, 7], CHAPEU: [0, 7], ROSTO: [0, 7], TINTA: [0, 7], MANGA: [6, 7], CORDAO: [6, 6], MEIAO: [10, 6], CALCA: [10, 6], CHUTEIRA: [10, 6], LUVA: [6, 7] };

export function desenharIcone(canvas: HTMLCanvasElement, item: Item, base: Visual, tecnico?: { time: TimeId; nome: string }): void {
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const { width: w, height: h } = canvas;
  // Itens da T4 (ADR-0154): o próprio boneco vestindo a peça, recortado onde ela fica.
  // Rastro de fogo (ADR-0155): a bola com o fogo atrás.
  if (item.encaixe === 'RASTRO') {
    const u = Math.floor(Math.min(w / 12, h / 6));
    ['#7A1F2B', '#D8322A', '#F08A1C', '#F7C531', '#FFF2A8'].forEach((cor, k) => {
      ctx.fillStyle = cor;
      ctx.fillRect((1 + k * 1.6) * u, (2.5 - (k % 2) * 0.5) * u, 1.6 * u, 1.6 * u);
    });
    ctx.fillStyle = '#15110E';
    ctx.fillRect(9 * u, 1.5 * u, 3 * u, 3 * u);
    ctx.fillStyle = '#F2F2EE';
    ctx.fillRect(9.5 * u, 2 * u, 2 * u, 2 * u);
    return;
  }
  // Beira do campo (T5): a peça sozinha.
  if (item.encaixe === 'BEIRA') return desenharBeira(ctx, item.estilo as BeiraDaLoja, w, h);
  if (item.fase >= 3 && item.encaixe !== 'FAIXA' && item.encaixe !== 'COMEMORACAO') {
    const img = (item.tecnico
      ? spriteDoTecnico('PARADO', tecnico?.time ?? 'ONC', tecnico?.nome ?? '@exemplo', { [item.encaixe]: item.codigo })
      : sprite('FRENTE_PARADO', { ...base, numero: null, ...vestir({ [item.encaixe]: item.codigo }, true) })) as CanvasImageSource;
    const [y0, altura] = item.tecnico ? [0, 12] : (RECORTE[item.encaixe] ?? [0, 16]);
    const esc = Math.floor(Math.min(h / altura, w / 12));
    ctx.drawImage(img, 0, y0, 12, altura, Math.floor((w - 12 * esc) / 2), Math.floor((h - altura * esc) / 2), 12 * esc, altura * esc);
    return;
  }
  // Gorro de Natal (ADR-0150), do Jogador ou do Técnico: a cabeça do boneco com o gorro.
  const grade = item.estilo === 'GORRO_NATAL' ? undefined : DESENHOS[item.encaixe];
  // Com segunda cor (Faixa da Mata, ADR-0108): a frente da faixa ganha a folha no centro.
  // O Terno tem a gravata vermelha.
  // O Boné do Técnico sai na cor do Time (a camisa do boneco de base).
  if (grade) return desenharGrade(ctx, item.detalhe && item.encaixe === 'FAIXA' ? comFolha(grade) : grade, item.encaixe === 'BONE' ? base.camisa : item.cor, w, h, item.encaixe === 'ROUPA' ? '#D8322A' : item.detalhe);
  if (item.encaixe === 'COMEMORACAO') {
    // Imitar o bicho: o ícone mostra o gesto da Onça (cada Time tem o seu no jogo).
    const q = quadroDaComemoracao(item.estilo as never, PARADA[item.estilo!] ?? 0.5, 'ONC');
    const img = sprite(q.pose, base) as CanvasImageSource;
    if (item.estilo === 'PRESENTE' && q.efeito) return desenharPresente(ctx, img, q.efeito, w, h);
    if (item.estilo! in CAIXA_DA_T5 && q.efeito) return desenharPresente(ctx, img, q.efeito, w, h, CAIXA_DA_T5[item.estilo as ComemoracaoDaT5], q.pulo);
    const esc = Math.floor(h / 16);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    if (q.angulo) ctx.rotate(q.angulo);
    if (q.espelhar) ctx.scale(-1, 1);
    ctx.drawImage(img, -6 * esc, -8 * esc, 12 * esc, 16 * esc);
    ctx.restore();
    return;
  }
  // Penteado, barba e gorro: só a cabeça do boneco (as 7 primeiras linhas), de frente e bem grande.
  const v: Visual = {
    ...base,
    numero: null,
    ...(item.estilo === 'GORRO_NATAL' ? { chapeu: 'GORRO_NATAL' as const } : item.encaixe === 'CORTE' ? { corte: item.estilo as NonNullable<Visual['corte']> } : { barba: item.estilo as NonNullable<Visual['barba']> }),
  };
  const img = sprite('FRENTE_PARADO', v) as CanvasImageSource;
  const esc = Math.floor(Math.min(h / 7, w / 12));
  ctx.drawImage(img, 0, 0, 12, 7, Math.floor((w - 12 * esc) / 2), Math.floor((h - 7 * esc) / 2), 12 * esc, 7 * esc);
}

/** Desenha todos os ícones de peça dentro de `raiz`. */
export function desenharIcones(raiz: ParentNode, base: Visual, tecnico?: { time: TimeId; nome: string }): void {
  for (const c of raiz.querySelectorAll<HTMLCanvasElement>('canvas[data-icone]')) {
    const item = ITEM_POR_CODIGO.get(c.dataset.icone ?? '');
    if (item) desenharIcone(c, item, base, tecnico);
  }
}
