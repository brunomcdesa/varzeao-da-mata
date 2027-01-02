/**
 * Treino jogável (ADR-0159) no painel do dono: escolhe a Habilidade, joga o QTE de timing com o
 * boneco do próprio Jogador e vê a Nota. A sessão (ritmo e zona) vem da borda; o resultado é
 * recalculado lá pelos tempos dos toques. Aqui o toque só é avaliado para mostrar na hora.
 */
import {
  HABILIDADES_DO_TREINO,
  NOME_DA_HABILIDADE_T4,
  NOME_DA_NOTA,
  PARTE_DO_GANHO,
  TOQUES_POR_SESSAO,
  VOLTAS_ATE_O_ERRO,
  avaliarToque,
  posicaoDoMarcador,
  type HabilidadeT4,
  type JogadorPublico,
  type NotaDoTreino,
  type ResultadoDoToque,
  type SessaoDoTreino,
} from '@liga/shared';
import { ALTURA_DA_CENA, LARGURA_DA_CENA, NOME_DO_TREINO, desenharCenaDoTreino, type HabilidadeDoTreino } from '@liga/renderer';
import type { TreinoFeito } from './treinoFeito.js';
import { html, type Html } from './ui.js';

type Api = <T>(caminho: string, corpo: unknown) => Promise<{ status: number; dados: T }>;
type Comeco = { ok?: boolean; mensagem?: string; erro?: string; sessaoId?: string; vale?: boolean; sessao?: SessaoDoTreino; valor?: number };
type Fim = { ok?: boolean; mensagem?: string; erro?: string; vale?: boolean; toques?: ResultadoDoToque[]; nota?: NotaDoTreino; ganho?: number; antes?: number; depois?: number; sequencia?: number; bonus?: boolean; dia?: string };

const virgula = (n: number) => n.toFixed(1).replace('.', ',');
/** Depois do toque, a cena mostra o lance por este tempo antes do próximo começar. */
const PAUSA_MS = 900;

function barrinha(valor: number): Html {
  return html`<span class="barra-habilidade" aria-hidden="true"><span style="width:${Math.max(0, Math.min(100, (valor / 99) * 100)).toFixed(1)}%"></span></span>`;
}

/** A dobra "Treino" do painel: lista das Habilidades e o botão de começar. */
export function blocoDoTreino(j: JogadorPublico, aberta: boolean): Html {
  const h = j.habilidades as unknown as Partial<Record<HabilidadeT4, number>>;
  return html`<details class="dobra treino-jogavel" data-dobra="treino" ${aberta ? 'open' : ''}>
    <summary>Treino <small data-treino-resumo>1 por dia</small></summary>
    <div class="treino-escolha">
      <p>Escolha uma Habilidade e toque quando o marcador passar no verde. O primeiro Treino do dia sobe a Habilidade (até 1 ponto); os outros são só prática. Vira à meia-noite.</p>
      <ul class="lista-treino" role="radiogroup" aria-label="Habilidade do Treino">
        ${HABILIDADES_DO_TREINO.map(
          (k, i) => html`<li><label class="opcao-treino">
            <input type="radio" name="habilidade-treino" value="${k}" ${i === 0 ? 'checked' : ''} />
            <span class="nome">${NOME_DA_HABILIDADE_T4[k]}</span>
            ${typeof h[k] === 'number' ? barrinha(h[k]!) : ''}
            <span class="valor">${typeof h[k] === 'number' ? virgula(h[k]!) : '—'}</span>
          </label></li>`,
        )}
      </ul>
      <p><button type="button" class="botao botao-destaque" data-treino-comecar>Começar Treino</button></p>
      <p class="legenda">7 Ouros seguidos: Conquista e 30 Moedas. Depois, cada Ouro seguido vale 1,5x.</p>
      <p class="estado-escolha" role="status" aria-live="polite" data-treino-estado></p>
    </div>
  </details>`;
}

/** Liga a dobra: começa a sessão pela borda e abre a tela do mini-jogo. */
export function ligarTreino(caixa: HTMLElement, j: JogadorPublico, sessao: string, api: Api, guardar: (t: TreinoFeito) => void): void {
  const bloco = caixa.querySelector<HTMLElement>('.treino-jogavel');
  if (!bloco) return;
  const estado = bloco.querySelector<HTMLElement>('[data-treino-estado]')!;
  const botao = bloco.querySelector<HTMLButtonElement>('[data-treino-comecar]')!;
  // Depois do Treino que vale, a página é redesenhada com a Habilidade nova (ADR-0241), já fora da tela do mini-jogo.
  let mudou = false;
  const aoFechar = () => {
    if (!mudou) return;
    mudou = false;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  };
  botao.addEventListener('click', async () => {
    const habilidade = (bloco.querySelector<HTMLInputElement>('input[name="habilidade-treino"]:checked')?.value ?? 'FIN') as HabilidadeT4;
    botao.disabled = true;
    estado.textContent = 'Preparando o Treino...';
    const r = await api<Comeco>('treino', { sessao, acao: 'COMECAR', habilidade }).catch(() => null);
    botao.disabled = false;
    if (!r?.dados.ok || !r.dados.sessao || !r.dados.sessaoId) {
      estado.textContent = r?.status === 401 ? 'O vínculo deste navegador expirou. Vincule de novo.' : (r?.dados.mensagem ?? r?.dados.erro ?? 'Não deu para começar agora. Tente de novo.');
      return;
    }
    estado.textContent = '';
    abrirTelaDoTreino(j, sessao, api, r.dados as Required<Pick<Comeco, 'sessaoId' | 'vale' | 'sessao' | 'valor'>>, () => botao.click(), (fim, fechado) => {
      if (!fim.vale) return;
      bloco.querySelector<HTMLElement>('[data-treino-resumo]')!.textContent = 'feito hoje';
      if (fim.dia && fim.ganho) guardar({ dia: fim.dia, habilidade: r.dados.sessao!.habilidade, ganho: fim.ganho });
      mudou = true;
      if (fechado) aoFechar();
    }, aoFechar);
  });
}

/** Tela cheia do mini-jogo: cena, barra, botão TOCAR e, no fim, a Nota. */
function abrirTelaDoTreino(
  j: JogadorPublico,
  sessao: string,
  api: Api,
  c: { sessaoId: string; vale: boolean; sessao: SessaoDoTreino; valor: number },
  denovo: () => void,
  concluido: (f: Fim, fechado: boolean) => void,
  aoFechar: () => void,
): void {
  const s = c.sessao;
  const hab = s.habilidade as HabilidadeDoTreino;
  const nome = NOME_DA_HABILIDADE_T4[s.habilidade];
  const tela = document.createElement('div');
  tela.className = 'treino-tela';
  tela.setAttribute('role', 'dialog');
  tela.setAttribute('aria-modal', 'true');
  tela.setAttribute('aria-label', `Treino de ${nome}`);
  const zona = s.zona * 100;
  tela.innerHTML = html`<div class="treino-caixa">
    <header class="treino-topo">
      <div><h2>Treino de ${nome}</h2><p>${NOME_DO_TREINO[hab].sub}${c.vale ? '' : ' · só prática hoje'}</p></div>
      <button type="button" class="treino-fechar" aria-label="Fechar o Treino">×</button>
    </header>
    <div class="treino-cena"><canvas class="pixel" width="${LARGURA_DA_CENA * 3}" height="${ALTURA_DA_CENA * 3}" aria-hidden="true"></canvas><p class="treino-lance" aria-hidden="true"></p></div>
    <div class="treino-qte placa">
      <p class="treino-feedback" role="status" aria-live="assertive"></p>
      <div class="treino-trilho" aria-hidden="true">
        <span class="zona-bom" style="left:${50 - zona * 1.8}%;width:${zona * 3.6}%"></span>
        <span class="zona-perfeito" style="left:${50 - zona / 2}%;width:${zona}%"></span>
        <span class="treino-marcador"></span>
      </div>
      <p class="treino-legenda" aria-hidden="true"><span>BOM</span><strong>PERFEITO</strong><span>BOM</span></p>
      <p class="treino-toques" aria-hidden="true">${Array.from({ length: TOQUES_POR_SESSAO }, () => html`<span></span>`)}</p>
      <p class="treino-contagem"></p>
      <button type="button" class="botao treino-tocar">TOCAR</button>
    </div>
    <div class="treino-resultado placa" hidden></div>
  </div>`.s;
  document.body.append(tela);
  const canvas = tela.querySelector('canvas')!;
  const lance = tela.querySelector<HTMLElement>('.treino-lance')!;
  const marcador = tela.querySelector<HTMLElement>('.treino-marcador')!;
  const feedback = tela.querySelector<HTMLElement>('.treino-feedback')!;
  const contagem = tela.querySelector<HTMLElement>('.treino-contagem')!;
  const quadrados = [...tela.querySelectorAll<HTMLElement>('.treino-toques span')];
  const tocar = tela.querySelector<HTMLButtonElement>('.treino-tocar')!;
  const quem = { time: j.time, posicao: j.posicao, nome: j.username };

  const inicio = performance.now();
  const tempos: number[] = [];
  const resultados: ResultadoDoToque[] = [];
  let i = 0;
  let comecoDoToque = inicio + 600;
  let pausaAte = 0;
  let fechado = false;
  let quadro = 0;

  const fechar = (sair = true) => {
    fechado = true;
    cancelAnimationFrame(quadro);
    document.removeEventListener('keydown', tecla);
    tela.remove();
    if (sair) aoFechar();
  };
  const tecla = (e: KeyboardEvent) => {
    if (e.key === 'Escape') fechar();
    else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      registrar();
    }
  };
  document.addEventListener('keydown', tecla);
  tela.querySelector('.treino-fechar')!.addEventListener('click', () => fechar());
  tocar.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    registrar();
  });

  function registrar(ms?: number) {
    const agora = performance.now();
    if (i >= TOQUES_POR_SESSAO || agora < comecoDoToque || agora < pausaAte) return;
    const t = Math.round(ms ?? agora - comecoDoToque);
    const r = avaliarToque(s, i, t);
    tempos.push(t);
    resultados.push(r);
    quadrados[i]!.dataset.r = r;
    feedback.textContent = r === 'ERRO' ? 'ERROU!' : `${r}!`;
    feedback.dataset.r = r;
    i++;
    pausaAte = agora + PAUSA_MS;
    comecoDoToque = pausaAte;
    if (i === TOQUES_POR_SESSAO) void concluir(pausaAte - agora);
  }

  function desenhar() {
    if (fechado) return;
    const agora = performance.now();
    // Sem toque por 3 idas e voltas, conta como Erro (o mesmo limite da borda).
    if (i < TOQUES_POR_SESSAO && agora >= comecoDoToque && agora - comecoDoToque > VOLTAS_ATE_O_ERRO * 2 * s.travessiaMs[i]!) registrar(VOLTAS_ATE_O_ERRO * 2 * s.travessiaMs[i]! + 1);
    const ultimo = resultados.length ? resultados[resultados.length - 1]! : null;
    const desde = ultimo ? (agora - (pausaAte - PAUSA_MS)) / 1000 : 99;
    lance.textContent = desenharCenaDoTreino(canvas, hab, quem, (agora - inicio) / 1000, ultimo, desde) ?? '';
    // Na pausa depois do toque, o marcador fica onde a pessoa tocou.
    const pos = i < TOQUES_POR_SESSAO && agora >= comecoDoToque ? posicaoDoMarcador(s, i, agora - comecoDoToque) : i > 0 ? posicaoDoMarcador(s, i - 1, tempos[i - 1]!) : 0;
    marcador.style.left = `${(pos * 100).toFixed(2)}%`;
    if (agora >= pausaAte && i < TOQUES_POR_SESSAO) feedback.textContent = '';
    contagem.textContent = `Toque ${Math.min(i + 1, TOQUES_POR_SESSAO)} de ${TOQUES_POR_SESSAO}`;
    quadro = requestAnimationFrame(desenhar);
  }
  quadro = requestAnimationFrame(desenhar);

  async function concluir(esperaMs: number) {
    tocar.disabled = true;
    const r = await api<Fim>('treino', { sessao, acao: 'CONCLUIR', sessaoId: c.sessaoId, tempos }).catch(() => null);
    // Mesmo com a tela já fechada, o Treino valeu: guarda antes de mostrar a Nota.
    if (r?.dados.ok && r.dados.nota) concluido(r.dados, fechado);
    await new Promise((ok) => setTimeout(ok, Math.max(0, esperaMs)));
    if (fechado) return;
    const caixaRes = tela.querySelector<HTMLElement>('.treino-resultado')!;
    tela.querySelector<HTMLElement>('.treino-qte')!.hidden = true;
    caixaRes.hidden = false;
    const f = r?.dados;
    if (!f?.ok || !f.nota) {
      caixaRes.innerHTML = html`<p>${f?.mensagem ?? f?.erro ?? 'Não deu para salvar o Treino. Tente de novo.'}</p><p><button type="button" class="botao" data-sair>Fechar</button></p>`.s;
    } else {
      const contas = (k: ResultadoDoToque) => (f.toques ?? []).filter((x) => x === k).length;
      caixaRes.innerHTML = html`<p class="treino-nota nota-${f.nota.toLowerCase()}"><span class="estrela-nota" aria-hidden="true">★</span> ${NOME_DA_NOTA[f.nota]}</p>
        <p class="legenda">${contas('PERFEITO')} Perfeitos · ${contas('BOM')} Bons · ${contas('ERRO')} Erros</p>
        ${f.vale
          ? html`<p class="treino-ganho"><span>${nome}</span> ${virgula(f.antes ?? 0)} → <strong>${virgula(f.depois ?? 0)}</strong></p>
            <p class="treino-mais">+${virgula(f.ganho ?? 0)}</p>
            <p class="legenda">${NOME_DA_NOTA[f.nota]} = ${Math.round(PARTE_DO_GANHO[f.nota] * 100)}% do ganho do dia${f.bonus ? ' · Bônus de Ouro 1,5x' : ''}</p>`
          : html`<p class="legenda">Só prática: o Treino que vale hoje já foi feito.</p>`}
        <p class="treino-sequencia">${f.sequencia ?? 0} ${f.sequencia === 1 ? 'dia' : 'dias'} seguidos treinando</p>
        <p class="legenda">Ouro só com todos os toques Perfeitos.</p>
        <p class="treino-botoes"><button type="button" class="botao" data-denovo>Praticar de novo</button> <button type="button" class="botao" data-sair>Fechar</button></p>`.s;
      caixaRes.querySelector('[data-denovo]')!.addEventListener('click', () => {
        fechar(false);
        denovo();
      });
    }
    caixaRes.querySelector('[data-sair]')!.addEventListener('click', () => fechar());
  }
}
