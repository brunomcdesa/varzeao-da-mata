/**
 * Mede se o aparelho está dando conta da Visão 3D. A meta é 30 quadros por segundo num celular
 * intermediário: abaixo disso baixa a qualidade um degrau por vez e, no último, pede para voltar ao 2D.
 */
export type Qualidade = 'ALTA' | 'MEDIA' | 'BAIXA';
const DEGRAUS: readonly Qualidade[] = ['ALTA', 'MEDIA', 'BAIXA'];

/** Quadros medidos antes de decidir. */
const AMOSTRA = 75;
/** ms por quadro acima do qual a qualidade baixa (24 quadros/s) e, no último degrau, o 3D desiste (18). */
const LENTO = 1000 / 24;
const TRAVANDO = 1000 / 18;
/** Quadros ignorados no começo e depois de cada troca (montar a cena não conta). */
const AQUECE = 30;

export class Ritmo {
  qualidade: Qualidade;
  private tempos: number[] = [];
  private pular = AQUECE;
  constructor(inicial: Qualidade = 'ALTA') {
    this.qualidade = inicial;
  }

  /** `ms` desde o quadro anterior. Diz o que mudou: baixou a qualidade ou desistiu. */
  quadro(ms: number): 'BAIXOU' | 'DESISTE' | null {
    // Aba escondida ou celular bloqueado: não é lentidão.
    if (ms > 1000 || ms <= 0) {
      this.tempos = [];
      this.pular = AQUECE;
      return null;
    }
    if (this.pular > 0) {
      this.pular--;
      return null;
    }
    this.tempos.push(ms);
    if (this.tempos.length < AMOSTRA) return null;
    // A mediana não se assusta com um engasgo isolado.
    const meio = this.tempos.sort((a, b) => a - b)[AMOSTRA >> 1]!;
    this.tempos = [];
    const k = DEGRAUS.indexOf(this.qualidade);
    if (k < DEGRAUS.length - 1) {
      if (meio <= LENTO) return null;
      this.qualidade = DEGRAUS[k + 1]!;
      this.pular = AQUECE;
      return 'BAIXOU';
    }
    return meio > TRAVANDO ? 'DESISTE' : null;
  }
}
