/** O Técnico à beira do campo na Visão 3D (ADR-0111): pose de cada gesto e os objetos da Loja do Técnico. Só contas. */
import { ITEM_POR_CODIGO, type EncaixeDoTecnico, type ItensEquipados } from '@liga/shared';
import type { GestoDoTecnico } from '../tecnico.js';
import type { Visual } from '../sprites.js';
import type { Forma, Peca } from './aderecos.js';
import { CENTRO_DA_CABECA } from './boneco.js';
import { comemorar, parado, type Pose } from './gestos.js';

export function poseDoTecnico(gesto: GestoDoTecnico, s: number, ocupaAMao: boolean): Pose {
  const base = parado(s, false, 2);
  switch (gesto) {
    case 'VIBRA':
      return comemorar(s, 1);
    case 'MAOS_NA_CABECA':
      return { ...base, aE: 1.9, aD: 1.9, oE: -0.7, oD: -0.7, cE: -2.25, cD: -2.25, hx: 0.25, tx: 0.12 };
    case 'RECLAMA': {
      // Braço para o alto e para baixo, cobrando o juiz.
      const f = 0.5 + 0.5 * Math.sin(s * 7);
      return { ...base, oD: -1.6 - f * 1.1, aD: 0.35, cD: -0.3 - f * 0.4, aE: 0.5, oE: -0.3, cE: -1.2, hx: -0.12, tx: 0.12, ty: 0.15 * (f - 0.5) };
    }
    case 'PARADO':
      return ocupaAMao ? { ...base, oE: -0.45, aE: 0.12, gE: 0.5, cE: -1.35, hx: 0.05 } : { ...base, oE: -0.1, aE: 0.62, gE: 1, cE: -1.5 };
  }
}

/** Os objetos dos Itens do Técnico: na cabeça, no peito, nas mãos e no chão ao lado. */
export function pecasDoTecnico(itens: ItensEquipados | null | undefined, cores: Pick<Visual, 'camisa' | 'detalhe'> & { doTime: string }, gesto: GestoDoTecnico): Peca[] {
  const pecas: Peca[] = [];
  const estilo = (e: EncaixeDoTecnico) => {
    const i = ITEM_POR_CODIGO.get(itens?.[e] ?? '');
    return i?.encaixe === e ? i.estilo : undefined;
  };
  const por = (em: Peca['em'], forma: Forma, cor: string, p: Peca['p'], e: Peca['e'], g?: Peca['g'], semContorno?: true) =>
    pecas.push({ em, forma, cor, p, e, ...(g ? { g } : {}), ...(semContorno ? { semContorno } : {}) });
  const y = CENTRO_DA_CABECA;
  const branco = '#f2f2ee';
  switch (estilo('BONE')) {
    case 'DO_TIME':
      por('CABECA', 'CASCO', cores.doTime, [0, y + 0.05, -0.03], [0.485, 0.47, 0.5], [-0.1, 0, 0]);
      por('CABECA', 'CILINDRO', cores.detalhe, [0, y + 0.15, 0.36], [0.27, 0.035, 0.27], [0.15, 0, 0]);
      break;
    case 'PALHA':
      por('CABECA', 'CILINDRO', '#e2c46a', [0, y + 0.2, -0.02], [0.74, 0.04, 0.74], [-0.08, 0, 0]);
      por('CABECA', 'CASCO', '#e2c46a', [0, y + 0.17, -0.04], [0.455, 0.42, 0.46], [-0.08, 0, 0]);
      por('CABECA', 'CILINDRO', '#8b2a1f', [0, y + 0.255, -0.04], [0.452, 0.08, 0.457], [-0.08, 0, 0], true);
      break;
    case 'VISEIRA':
      por('CABECA', 'CILINDRO', branco, [0, y + 0.17, -0.01], [0.435, 0.1, 0.445], [-0.1, 0, 0]);
      por('CABECA', 'CILINDRO', branco, [0, y + 0.15, 0.36], [0.28, 0.035, 0.28], [0.15, 0, 0]);
  }
  const roupa = estilo('ROUPA');
  if (roupa === 'TERNO') {
    por('TRONCO', 'CAIXA', branco, [0, 0.46, 0.158], [0.13, 0.2, 0.03], [-0.12, 0, 0], true);
    por('TRONCO', 'CAIXA', cores.detalhe, [0, 0.36, 0.186], [0.05, 0.32, 0.02], [-0.04, 0, 0], true);
  } else {
    // O zíper do agasalho.
    por('TRONCO', 'CAIXA', cores.detalhe, [0, 0.3, 0.183], [0.028, 0.5, 0.012], [-0.03, 0, 0], true);
  }
  if (estilo('APITO')) {
    for (const x of [-1, 1]) por('TRONCO', 'CILINDRO', '#e9e2cf', [x * 0.055, 0.44, 0.182], [0.009, 0.25, 0.009], [-0.1, 0, x * -0.42], true);
    por('TRONCO', 'CILINDRO', '#c8ccd2', [0, 0.31, 0.205], [0.04, 0.05, 0.04], [0, 0, Math.PI / 2]);
  }
  const prancheta = !!estilo('PRANCHETA');
  const livre = gesto === 'PARADO' || gesto === 'RECLAMA';
  if (prancheta && livre) {
    por('MAO_E', 'CAIXA', '#a0703c', [0.03, -0.04, 0.12], [0.32, 0.025, 0.42]);
    por('MAO_E', 'CAIXA', branco, [0.03, -0.02, 0.12], [0.26, 0.02, 0.34], undefined, true);
  }
  const mao = prancheta ? 'MAO_D' : 'MAO_E';
  if (livre && estilo('MAO') === 'CAFE') {
    por(mao, 'CILINDRO', '#c8ccd2', [0, -0.03, 0.05], [0.07, 0.3, 0.07], [Math.PI / 2, 0, 0]);
    por(mao, 'CILINDRO', '#d8322a', [0, -0.03, 0.22], [0.06, 0.08, 0.06], [Math.PI / 2, 0, 0]);
  }
  if (livre && estilo('MAO') === 'MEGAFONE') por(mao, 'CONE', branco, [0, -0.05, 0.1], [0.16, 0.42, 0.16], [-Math.PI / 2, 0, 0]);
  switch (estilo('BEIRA')) {
    case 'GUARDA_SOL':
      por('CHAO', 'CILINDRO', '#c9b48a', [-1.5, 1.5, -0.4], [0.05, 3, 0.05]);
      por('CHAO', 'CONE', '#d8322a', [-1.5, 2.95, -0.4], [1.5, 0.7, 1.5]);
      por('CHAO', 'CONE', branco, [-1.5, 3.07, -0.4], [1.02, 0.5, 1.02], undefined, true);
      por('CHAO', 'CONE', '#d8322a', [-1.5, 3.2, -0.4], [0.55, 0.28, 0.55], undefined, true);
      break;
    case 'COOLER':
      por('CHAO', 'CAIXA', '#2f6fe0', [-0.3, 0.27, 1.1], [0.5, 0.5, 0.8]);
      por('CHAO', 'CAIXA', branco, [-0.3, 0.57, 1.1], [0.54, 0.12, 0.84]);
  }
  return pecas;
}
