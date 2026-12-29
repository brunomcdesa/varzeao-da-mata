/**
 * Avisos do App (ADR-0042): liga e desliga as notificações deste aparelho.
 * O navegador cria o endereço de notificação; a borda guarda o endereço e os Times escolhidos.
 */
import type { TimeId } from '@liga/shared';
import { BASE_API, VAPID_PUBLICA } from './dados.js';
import { ehIos } from './instalacao.js';

const CHAVE = 'varzeao:avisos';

export type SuporteAosAvisos =
  /** Pode ativar. */
  | 'ok'
  /** iPhone/iPad fora do App: só recebe aviso com o App instalado. */
  | 'instalar'
  /** A pessoa bloqueou as notificações do site. */
  | 'bloqueado'
  /** Navegador sem notificações, ou os Avisos ainda não estão ligados na Liga. */
  | 'sem-suporte';

export const abertoComoApp = (): boolean =>
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function suporteAosAvisos(): SuporteAosAvisos {
  if (!VAPID_PUBLICA || !BASE_API) return 'sem-suporte';
  if (ehIos({ userAgent: navigator.userAgent, pontosDeToque: navigator.maxTouchPoints ?? 0 }) && !abertoComoApp()) return 'instalar';
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return 'sem-suporte';
  return Notification.permission === 'denied' ? 'bloqueado' : 'ok';
}

/** O Vínculo deste navegador (meuPersonagem.ts), para os Avisos pessoais (ADR-0111). */
function vinculo(): { sessao: string; jogadorId: string } | null {
  try {
    const v = JSON.parse(localStorage.getItem('varzeao:vinculo') ?? 'null') as { sessao?: string; jogadorId?: string } | null;
    return v?.sessao && v.jogadorId ? { sessao: v.sessao, jogadorId: v.jogadorId } : null;
  } catch {
    return null;
  }
}

/** O que este aparelho lembra dos Avisos. `endpoint` e `em`: o último registro aceito pela borda. */
interface AvisosGuardados {
  times: TimeId[];
  pessoa?: string;
  treino?: boolean;
  endpoint?: string;
  em?: number;
}

function guardados(): AvisosGuardados | null {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as AvisosGuardados | null;
    return v?.times ? v : null;
  } catch {
    return null;
  }
}

/** Times que este aparelho segue (null: Avisos desligados). */
export const timesComAviso = (): TimeId[] | null => guardados()?.times ?? null;

/** "Hora do Treino" (ADR-0159) ligado neste aparelho. */
export const treinoComAviso = (): boolean => guardados()?.treino === true;

function guardar(g: AvisosGuardados | null): void {
  try {
    if (g) localStorage.setItem(CHAVE, JSON.stringify(g));
    else localStorage.removeItem(CHAVE);
  } catch {
    /* sem armazenamento: a borda continua mandando; só a tela não lembra */
  }
}

function chave(base64url: string): Uint8Array<ArrayBuffer> {
  const b = atob(base64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (base64url.length % 4)) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

async function postar(caminho: string, corpo: unknown): Promise<void> {
  const r = await fetch(`${BASE_API}${caminho}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  if (!r.ok) {
    const j = (await r.json().catch(() => null)) as { erro?: string } | null;
    throw new Error(j?.erro ?? 'Não deu agora. Tente de novo daqui a pouco.');
  }
}

/** O endereço de notificação do aparelho; cria outro se não há ou se foi feito com outra chave da Liga. */
async function assinaturaDoAparelho(): Promise<PushSubscription> {
  const { pushManager } = await navigator.serviceWorker.ready;
  const publica = chave(VAPID_PUBLICA);
  const atual = await pushManager.getSubscription();
  if (atual) {
    const usada = atual.options?.applicationServerKey;
    const bytes = usada ? new Uint8Array(usada) : null;
    if (!bytes || (bytes.length === publica.length && bytes.every((b, i) => b === publica[i]))) return atual;
    await atual.unsubscribe();
  }
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publica });
}

async function registrar(assinatura: PushSubscription, times: TimeId[], treino: boolean): Promise<void> {
  const v = vinculo();
  await postar('avisos', { assinatura: assinatura.toJSON(), times, ...(v ? { sessao: v.sessao } : {}), ...(treino && v ? { treino: true } : {}) });
  guardar({ times, ...(v ? { pessoa: v.jogadorId } : {}), ...(treino && v ? { treino: true } : {}), endpoint: assinatura.endpoint, em: Date.now() });
}

/** Liga (ou troca os Times). Precisa vir de um toque: o navegador pede a permissão aqui. */
export async function ativarAvisos(times: TimeId[], treino = false): Promise<void> {
  const permissao = await Notification.requestPermission();
  if (permissao !== 'granted') throw new Error('Sem permissão, o celular não mostra os Avisos.');
  await registrar(await assinaturaDoAparelho(), times, treino);
}

const UM_DIA_MS = 24 * 3600_000;

/**
 * Ao abrir o App, com os Avisos ligados: registra o aparelho de novo na borda se o endereço de
 * notificação mudou ou sumiu, se o Vínculo é outro (Avisos pessoais, ADR-0111) ou se passou um dia.
 * O navegador troca o endereço sozinho e a borda esquece o antigo: sem isto, a tela dizia
 * "ligados" e nada chegava (ADR-0042). Sem toque e sem tela.
 */
export async function renovarAvisos(): Promise<void> {
  const g = guardados();
  if (!g || suporteAosAvisos() !== 'ok' || Notification.permission !== 'granted') return;
  const assinatura = await assinaturaDoAparelho();
  const v = vinculo();
  const emDia = g.endpoint === assinatura.endpoint && Date.now() - (g.em ?? 0) < UM_DIA_MS && (!v || g.pessoa === v.jogadorId);
  if (!emDia) await registrar(assinatura, g.times, g.treino === true);
}

export async function desativarAvisos(): Promise<void> {
  const reg = await navigator.serviceWorker.ready;
  const assinatura = await reg.pushManager.getSubscription();
  if (assinatura) {
    await postar('avisos/desativar', { endpoint: assinatura.endpoint });
    await assinatura.unsubscribe();
  }
  guardar(null);
}
