/** Opções do visual do boneco (ADR-0013): o desenho (renderer), o site e o worker usam as mesmas. */
export const PELES = ['#F3CDA8', '#E2AE80', '#C68B59', '#9A6238', '#6E4426', '#4B2E1B'] as const;
/** As 7 primeiras são as do sorteio pelo @; as duas últimas (grisalho, loiro) só por escolha. */
export const CABELOS = ['#1C130D', '#2E1D12', '#4A2E19', '#7A4A22', '#B98A3E', '#111111', '#3A2A20', '#C9C9C9', '#E8C547'] as const;
/**
 * Penteados grátis do Meu Personagem. Os três últimos chegaram com o Boneco feminino (ADR-0156),
 * mas valem para qualquer Boneco. O coque é só o Corte da Loja (ADR-0154).
 */
export type Penteado = 'CURTO' | 'CARECA' | 'BLACK' | 'MOICANO' | 'RABO' | 'SOLTO' | 'TRANCADO';
export const PENTEADOS: readonly Penteado[] = ['CURTO', 'CARECA', 'BLACK', 'MOICANO', 'RABO', 'SOLTO', 'TRANCADO'];
/** Os penteados de antes da T4 (os únicos antes do Boneco feminino). */
export const PENTEADOS_ATE_A_T3: readonly Penteado[] = ['CURTO', 'CARECA', 'BLACK', 'MOICANO'];

/** Boneco feminino e penteados novos (ADR-0156): a partir da T4. */
export const PRIMEIRA_TEMPORADA_COM_BONECO = 4;
export const temBoneco = (numeroDaTemporada: number): boolean => numeroDaTemporada >= PRIMEIRA_TEMPORADA_COM_BONECO;
/** Os penteados que o Meu Personagem oferece na Temporada. */
export const penteadosDaTemporada = (numeroDaTemporada: number): readonly Penteado[] => (temBoneco(numeroDaTemporada) ? PENTEADOS : PENTEADOS_ATE_A_T3);
export const NOME_DO_PENTEADO: Record<Penteado, string> = {
  CURTO: 'Curto',
  CARECA: 'Careca',
  BLACK: 'Black',
  MOICANO: 'Moicano',
  RABO: 'Rabo de cavalo',
  SOLTO: 'Longo solto',
  TRANCADO: 'Tranças longas',
};

/** Boneco (ADR-0156): a silhueta do Jogador e como o Narrador fala dele ("a goleira"). */
export type Boneco = 'MASCULINO' | 'FEMININO';
export const BONECOS: readonly Boneco[] = ['MASCULINO', 'FEMININO'];
export const NOME_DO_BONECO: Record<Boneco, string> = { MASCULINO: 'Masculino', FEMININO: 'Feminino' };

export interface Aparencia {
  pele: string;
  cabelo: string;
  penteado?: Penteado;
  /** Sem ele, masculino (todo Jogador antes do ADR-0156). */
  boneco?: Boneco;
}

/** Visual vindo do site: pele, cabelo e penteado obrigatórios; o Boneco, se vier, precisa ser um dos dois. */
export function aparenciaValida(v: unknown, numeroDaTemporada = PRIMEIRA_TEMPORADA_COM_BONECO): v is Required<Pick<Aparencia, 'pele' | 'cabelo' | 'penteado'>> & Pick<Aparencia, 'boneco'> {
  const x = v as Partial<Aparencia> | null;
  const comBoneco = temBoneco(numeroDaTemporada);
  return Boolean(
    x &&
      (PELES as readonly string[]).includes(String(x.pele)) &&
      (CABELOS as readonly string[]).includes(String(x.cabelo)) &&
      penteadosDaTemporada(numeroDaTemporada).includes(x.penteado as Penteado) &&
      (x.boneco === undefined || (BONECOS.includes(x.boneco) && (comBoneco || x.boneco === 'MASCULINO'))),
  );
}

export const ehFeminino = (a: Pick<Aparencia, 'boneco'> | null | undefined): boolean => a?.boneco === 'FEMININO';
