/**
 * Uniforme do Time na página do Time (ADR-0153), a partir da T4. Todo mundo vê o uniforme que vale
 * no próximo jogo escalado; quem decide (o Técnico, ou o Capitão de Time sem Técnico) monta no
 * Montador: Uniforme 1 (principal do escudo, fixa), Uniforme 2 e a cor do goleiro.
 */
import {
  IDENTIDADE,
  MODELOS_DA_CAMISA,
  NOME_DO_MODELO,
  PALETA_DO_UNIFORME,
  codigoDoUniforme,
  erroDoUniforme,
  uniformePadrao,
  type ModeloDaCamisa,
  type PecasDoUniforme,
  type TimeId,
  type UniformeDoTime,
} from '@liga/shared';
import { sprite, visualDoJogador, type Pose } from '@liga/renderer';
import { enviarEscolhaDoVinculo } from './meuPersonagem.js';
import { html, type Html } from './ui.js';

type Aba = 'U1' | 'U2' | 'GOL';
type Alvo = 'camisa' | 'detalhe' | 'calcao' | 'meiao';
const NOME_DO_ALVO: Record<Alvo, string> = { camisa: 'Principal', detalhe: '2ª cor', calcao: 'Calção', meiao: 'Meião' };

/** Os três bonecos do provador: de frente, de costas com o 10 e o goleiro. */
const provador = (rotulo: string): Html =>
  html`<div class="provador provador-uniforme" aria-label="${rotulo}">
    <canvas class="pixel previa-boneco" data-uniforme-pose="FRENTE_PARADO" width="72" height="96"></canvas>
    <canvas class="pixel previa-boneco" data-uniforme-pose="COSTAS_PARADO" width="72" height="96"></canvas>
    <canvas class="pixel previa-boneco" data-uniforme-pose="GOL" width="72" height="96"></canvas>
  </div>`;

/** O que todo mundo vê na aba Uniforme. */
export function blocoDoUniforme(time: TimeId, u: UniformeDoTime | undefined): Html {
  const x = u ?? uniformePadrao(time);
  return html`<section class="uniforme-do-time" aria-labelledby="titulo-uniforme">
    <h2 id="titulo-uniforme" class="secao">Uniforme <small>vale no próximo jogo escalado</small></h2>
    <div class="vestiario"><div class="provador-e-balcao">${provador('O uniforme do Time')}
      <div class="balcao">
        <p class="balcao-peca">${NOME_DO_MODELO[x.uniforme1.modelo]}</p>
        <p class="balcao-detalhe">${u ? 'Montado pelo Técnico (sem Técnico, pelo Capitão).' : 'O uniforme de sempre, nas cores do escudo.'}${x.uniforme2 ? ` Uniforme 2: ${NOME_DO_MODELO[x.uniforme2.modelo].toLowerCase()}, quando as camisas se confundem.` : ''}</p>
      </div></div></div>
  </section>`;
}

/** Desenha os bonecos do provador com o uniforme (a peça da aba aberta). */
function desenharProvador(raiz: HTMLElement, time: TimeId, u: UniformeDoTime, aba: Aba): void {
  const linha = aba === 'U2' && u.uniforme2 ? u.uniforme2 : u.uniforme1;
  const comU2: UniformeDoTime = { ...u, uniforme1: linha };
  for (const c of raiz.querySelectorAll<HTMLCanvasElement>('canvas[data-uniforme-pose]')) {
    const pose = c.dataset.uniformePose!;
    const goleiro = pose === 'GOL';
    const v = { ...visualDoJogador(time, goleiro ? 'GOL' : 'ATA', '@exemplo', comU2), numero: pose === 'COSTAS_PARADO' ? 10 : null };
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(sprite((goleiro ? 'FRENTE_PARADO' : pose) as Pose, v) as CanvasImageSource, 0, 0, c.width, c.height);
  }
}

export function ligarVisaoDoUniforme(raiz: HTMLElement, time: TimeId, u: UniformeDoTime | undefined): void {
  desenharProvador(raiz, time, u ?? uniformePadrao(time), 'U1');
}

const copia = (u: UniformeDoTime): UniformeDoTime => JSON.parse(JSON.stringify(u)) as UniformeDoTime;

/**
 * O Montador para quem decide. Monta o HTML em `lugar` e liga os toques: abas, modelo, alvo da
 * cor, paleta e Salvar (escolha UNIFORME com o código curto).
 */
export function ligarMontador(lugar: HTMLElement, time: TimeId, inicial: UniformeDoTime | undefined, depois: () => void): void {
  const u = copia(inicial ?? uniformePadrao(time));
  let aba: Aba = 'U1';
  let alvo: Alvo = 'detalhe';
  let mensagem = '';
  const pecas = (): PecasDoUniforme | null => (aba === 'U1' ? u.uniforme1 : aba === 'U2' ? u.uniforme2 : null);
  const corAtual = (): string | null => (aba === 'GOL' ? u.goleiro : (pecas()?.[alvo] ?? null));

  const desenhar = () => {
    const p = pecas();
    const erro = erroDoUniforme(time, u);
    const alvos: Alvo[] = aba === 'U1' ? ['detalhe', 'calcao', 'meiao'] : ['camisa', 'detalhe', 'calcao', 'meiao'];
    const sel = corAtual()?.toUpperCase();
    lugar.innerHTML = html`<section class="uniforme-do-time montador" aria-labelledby="titulo-montador">
      <h2 id="titulo-montador" class="secao">Uniforme <small>você monta · vale a partir do próximo jogo escalado</small></h2>
      <div class="subabas"><div class="subabas-barra" role="tablist">
        ${(['U1', 'U2', 'GOL'] as Aba[]).map((a) => html`<button type="button" role="tab" data-aba-uniforme="${a}" aria-selected="${String(a === aba)}">${a === 'U1' ? 'Uniforme 1' : a === 'U2' ? 'Uniforme 2' : 'Goleiro'}</button>`)}
      </div></div>
      <div class="vestiario"><div class="provador-e-balcao">${provador('Prévia do uniforme')}
        <div class="balcao">
          <p class="balcao-peca">${aba === 'GOL' ? 'Goleiro' : p ? NOME_DO_MODELO[p.modelo] : 'Uniforme 2 automático'}</p>
          <p class="balcao-detalhe">${
            aba === 'U1'
              ? 'A principal é a cor do escudo e não muda.'
              : aba === 'U2'
                ? p
                  ? 'Usado quando a camisa do rival se confunde com o Uniforme 1.'
                  : 'Sem montar, o jogo escolhe uma camisa clara ou escura com a cor do Time.'
                : u.goleiro
                  ? 'Camisa lisa, com a luva na cor do escudo.'
                  : 'Sem escolher, o goleiro usa as cores do escudo invertidas.'
          }</p>
          ${erro ? html`<p class="balcao-falta">${erro}</p>` : ''}
          <button type="button" class="botao" data-salvar-uniforme ${erro ? 'disabled' : ''}>Salvar uniforme</button>
          <p class="estado-escolha" role="status" aria-live="polite">${mensagem}</p>
        </div></div>
        <div class="prateleiras">
          ${aba === 'U2'
            ? html`<p class="trocar-u2"><button type="button" class="link" data-u2>${p ? 'Voltar ao automático' : 'Montar o Uniforme 2'}</button></p>`
            : aba === 'GOL' && u.goleiro
              ? html`<p class="trocar-u2"><button type="button" class="link" data-gol-padrao>Voltar às cores invertidas</button></p>`
              : ''}
          ${p
            ? html`<section class="prateleira" aria-label="Modelo"><h2>Modelo</h2><div class="estante">
                ${MODELOS_DA_CAMISA.map((m) => html`<button type="button" class="peca ${m === p.modelo ? 'usando' : ''}" data-modelo="${m}" aria-pressed="${String(m === p.modelo)}"><canvas class="pixel icone" data-icone-modelo="${m}" width="60" height="48" aria-hidden="true"></canvas><span class="etiqueta">${NOME_DO_MODELO[m]}</span></button>`)}
              </div></section>`
            : ''}
          ${p || aba === 'GOL'
            ? html`<section class="prateleira" aria-label="Cores"><h2>Cores</h2>
                ${p ? html`<div class="subabas"><div class="subabas-barra" role="tablist">${alvos.map((a) => html`<button type="button" role="tab" data-alvo="${a}" aria-selected="${String(a === alvo)}">${NOME_DO_ALVO[a]}</button>`)}</div></div>` : ''}
                <div class="estante">${PALETA_DO_UNIFORME.map(
                  (c) => html`<button type="button" class="peca ${c.cor.toUpperCase() === sel ? 'usando' : ''}" data-cor="${c.cor}" aria-pressed="${String(c.cor.toUpperCase() === sel)}"><span class="amostra-cor" style="background:${c.cor}" aria-hidden="true"></span><span class="etiqueta">${c.nome}</span></button>`,
                )}</div>
              </section>`
            : ''}
        </div>
      </div>
    </section>`.s;
    desenharProvador(lugar, time, u, aba);
    for (const c of lugar.querySelectorAll<HTMLCanvasElement>('canvas[data-icone-modelo]')) {
      const base = pecas()!;
      const v = visualDoJogador(time, 'ATA', '@exemplo', { ...u, uniforme1: { ...base, modelo: c.dataset.iconeModelo as ModeloDaCamisa } });
      const g = c.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      // Só o peito: as linhas 6 a 11 do boneco.
      g.drawImage(sprite('FRENTE_PARADO', v) as CanvasImageSource, 0, 6, 12, 6, 6, 0, 48, 48);
    }
  };

  lugar.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b || !lugar.contains(b)) return;
    mensagem = '';
    if (b.dataset.abaUniforme) {
      aba = b.dataset.abaUniforme as Aba;
      alvo = aba === 'U2' ? 'camisa' : 'detalhe';
    } else if (b.dataset.alvo) alvo = b.dataset.alvo as Alvo;
    else if (b.dataset.modelo && pecas()) pecas()!.modelo = b.dataset.modelo as ModeloDaCamisa;
    else if (b.dataset.cor) {
      if (aba === 'GOL') u.goleiro = b.dataset.cor;
      else if (pecas()) pecas()![alvo] = b.dataset.cor;
    } else if (b.hasAttribute('data-u2')) {
      const id = IDENTIDADE[time];
      u.uniforme2 = u.uniforme2 ? null : { modelo: 'LISA', camisa: '#F2EFE6', detalhe: id.primaria, calcao: '#F2EFE6', meiao: '#F2EFE6' };
      alvo = 'camisa';
    } else if (b.hasAttribute('data-gol-padrao')) u.goleiro = null;
    else if (b.hasAttribute('data-salvar-uniforme')) {
      b.disabled = true;
      mensagem = 'Enviando...';
      desenhar();
      void enviarEscolhaDoVinculo('UNIFORME', codigoDoUniforme(time, u)).then((r) => {
        mensagem = r.mensagem;
        desenhar();
        if (r.ok) setTimeout(depois, 1200);
      });
      return;
    } else return;
    desenhar();
  });
  desenhar();
}
