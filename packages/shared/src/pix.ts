/**
 * Pix estático da página Apoie (ADR-0167): o "copia e cola" (BR Code, padrão EMV do Banco
 * Central) montado no próprio site, sem intermediário. A chave é a chave aleatória do dono;
 * gerar o código não confirma pagamento: o dono confere no extrato.
 *
 * Cada campo é ID (2) + tamanho (2) + valor. O CRC16 (CCITT-FALSE: polinômio 0x1021, início
 * 0xFFFF) é calculado sobre tudo, incluindo o "6304" do próprio campo do CRC.
 */

/** Valores prontos dos botões da página Apoie, em centavos (fora eles, valor livre). */
export const VALORES_DO_APOIO = [500, 1000, 2000] as const;

export interface PixEstatico {
  chave: string;
  /** Nome do recebedor (até 25 letras, sem acento). */
  nome: string;
  /** Cidade do recebedor (até 15 letras, sem acento). */
  cidade: string;
  /** Em centavos; sem valor, a pessoa digita no banco. */
  valorCentavos?: number;
  /** Identificador do Pix (até 25 letras e números); "***" quando não há. */
  txid?: string;
  /** Informação adicional (26-02), só ASCII; corta para o campo 26 caber em 99 caracteres. */
  descricao?: string;
}

const semAcento = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\x20-\x7E]/g, '')
    .trim();

const campo = (id: string, valor: string) => `${id}${String(valor.length).padStart(2, '0')}${valor}`;

export function crc16Pix(texto: string): string {
  let crc = 0xffff;
  for (let i = 0; i < texto.length; i++) {
    crc ^= texto.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** O txid do aviso a partir do @: só letras e números, com o prefixo da Liga (ajuda a conferir). */
export function txidDoApoio(username: string): string {
  const limpo = username.replace(/^@+/, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return `VDM${limpo}`.slice(0, 25);
}

function contaDoRecebedor(chave: string, descricao?: string): string {
  const base = campo('00', 'br.gov.bcb.pix') + campo('01', chave);
  const texto = semAcento(descricao ?? '').slice(0, 99 - base.length - 4);
  return texto ? base + campo('02', texto) : base;
}

/** O "copia e cola" do Pix estático (o mesmo texto vira o QR Code). */
export function pixCopiaECola(p: PixEstatico): string {
  const valor = p.valorCentavos && p.valorCentavos > 0 ? campo('54', (p.valorCentavos / 100).toFixed(2)) : '';
  const txid = (p.txid ?? '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
  const corpo =
    campo('00', '01') +
    campo('26', contaDoRecebedor(p.chave.trim(), p.descricao)) +
    campo('52', '0000') +
    campo('53', '986') +
    valor +
    campo('58', 'BR') +
    campo('59', semAcento(p.nome).slice(0, 25)) +
    campo('60', semAcento(p.cidade).slice(0, 15)) +
    campo('62', campo('05', txid)) +
    '6304';
  return corpo + crc16Pix(corpo);
}

/** O valor digitado na página Apoie ("7,50", "R$ 7.5", "1.000,00", "10") em centavos; inválido = null. */
export function lerValorEmReais(texto: string): number | null {
  const limpo = texto.replace(/[R$\s]/g, '').replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(limpo)) return null;
  const c = Math.round(Number(limpo) * 100);
  return c > 0 ? c : null;
}
