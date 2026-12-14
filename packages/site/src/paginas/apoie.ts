/**
 * #/apoie — Apoio por Pix (ADR-0167, ADR-0168): escolhe o valor, paga pelo QR ou pelo copia e
 * cola e avisa (@, valor e nome do pagador). O dono confere no extrato e aprova no Painel do
 * Dono; aprovado, dá o Selo "Apoiou na T3" na Carreira e o @ nos créditos da Temporada.
 */
import qrcode from 'qrcode-generator';
import { lerValorEmReais, pixCopiaECola, VALORES_DO_APOIO } from '@liga/shared';
import { BASE_API, jogadores } from '../dados.js';
import { jogadorVinculado } from '../meuPersonagem.js';
import { Html, html } from '../ui.js';
import { desafio } from '../voto.js';
import type { Pagina } from './tipos.js';

interface Recebedor {
  chave: string | null;
  nome?: string;
  cidade?: string;
}

const reais = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function qrSvg(texto: string): string {
  const q = qrcode(0, 'M');
  q.addData(texto);
  q.make();
  return q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }).replace('<svg ', '<svg role="img" aria-label="QR Code do Pix" ');
}

const REGRA = html`<p class="apoie-regra">O apoio é só visual: não compra OVR, Habilidade, Escalação, Transferência nem Moedas.</p>`;

export const paginaApoie: Pagina = async (main) => {
  const recebedor: Recebedor = BASE_API ? await fetch(`${BASE_API}apoie`).then((r) => r.json() as Promise<Recebedor>).catch(() => ({ chave: null })) : { chave: null };
  const titulo = html`<h1>Apoie a Liga</h1>
    <p>O Varzeão é de graça e continua de graça. Um Pix de qualquer valor ajuda a pagar as vozes dos Narradores, o site e o domínio.</p>`;
  if (!recebedor.chave) {
    main.innerHTML = html`<section class="placa vazio apoie">${titulo}<p>O Pix da Liga chega em breve.</p>${REGRA}</section>`.s;
    return;
  }
  const chave = recebedor.chave;
  const vinculado = jogadorVinculado();
  const meuArroba = vinculado ? ((await jogadores().catch(() => [])).find((j) => j.id === vinculado)?.username ?? '') : '';

  let valor: number | null = VALORES_DO_APOIO[0];
  let livre = false;
  let arroba = meuArroba;
  let nomePagador = '';
  // #/apoie/teste: o @ vai na descrição do Pix (26-02), para testar se o banco do recebedor aceita e mostra.
  const emTeste = location.hash.endsWith('/apoie/teste');

  const botaoValor = (c: number): Html => html`<button type="button" class="apoie-valor" data-valor="${c}" aria-pressed="${String(!livre && valor === c)}">${reais(c)}</button>`;

  function desenhar(status = '', ok = false): void {
    const codigo = valor ? pixCopiaECola({ chave, nome: recebedor.nome ?? 'Varzeao da Mata', cidade: recebedor.cidade ?? 'Londrina', valorCentavos: valor, ...(arroba && emTeste ? { descricao: `Apoio @${arroba}` } : {}) }) : ''; // sem txid ('***'): banco recebedor recusou o Pix com txid próprio (ADR-0167)
    main.innerHTML = html`<section class="placa apoie">
      ${titulo}
      <ol class="apoie-ganha">
        <li><b>Selo de Apoiador</b> na sua Carreira ("Apoiou na T3").</li>
        <li>Seu <b>@ nos créditos</b> do Resumo da Temporada, sem o valor.</li>
        <li>Somando <b>R$ 30 na Temporada</b>, a <b>Faixa da Mata</b> (Item de Apoiador) para o seu boneco.</li>
      </ol>
      <p class="apoie-nota">Quem não joga entra nos créditos.</p>

      <h2>1. Escolha o valor</h2>
      <div class="apoie-valores" role="group" aria-label="Valor do Pix">
        ${VALORES_DO_APOIO.map(botaoValor)}
        <button type="button" class="apoie-valor" data-livre aria-pressed="${String(livre)}">Outro</button>
      </div>
      ${livre ? html`<label class="apoie-campo">Valor (R$)<input type="text" inputmode="decimal" name="valor" placeholder="7,50" value="${valor ? (valor / 100).toFixed(2).replace('.', ',') : ''}" autocomplete="off"></label>` : html``}

      <h2>2. Pague com Pix</h2>
      ${
        codigo
          ? html`<div class="apoie-qr">${new Html(qrSvg(codigo))}</div>
              <p class="apoie-total">${reais(valor!)}</p>
              <button type="button" class="botao" data-copiar>Copiar Pix copia e cola</button>`
          : html`<p class="apoie-nota">Digite um valor para gerar o Pix.</p>`
      }

      <h2>3. Avise que pagou</h2>
      <form class="apoie-aviso" novalidate>
        <label class="apoie-campo">Seu @ do Instagram<input type="text" name="arroba" value="${arroba}" placeholder="@seu.perfil" autocomplete="off" autocapitalize="none" spellcheck="false"></label>
        <label class="apoie-campo">Nome que aparece no Pix<input type="text" name="nome" value="${nomePagador}" placeholder="Primeiro nome e inicial" maxlength="60" autocomplete="off"></label>
        <div class="apoie-desafio" hidden></div>
        <button type="submit" class="botao" ${valor ? '' : 'disabled'}>Avisar o Pix de ${valor ? reais(valor) : '…'}</button>
      </form>
      <p class="apoie-status${ok ? ' ok' : ''}" aria-live="polite">${status}</p>
      <p class="apoie-nota">A conferência é feita à mão no extrato, em até 7 dias. O nome serve só para conferir e é apagado depois.</p>
      ${REGRA}
    </section>`.s;

    for (const b of main.querySelectorAll<HTMLButtonElement>('[data-valor]')) {
      b.addEventListener('click', () => {
        livre = false;
        valor = Number(b.dataset.valor);
        desenhar();
      });
    }
    main.querySelector('[data-livre]')?.addEventListener('click', () => {
      livre = true;
      valor = null;
      desenhar();
      main.querySelector<HTMLInputElement>('input[name=valor]')?.focus();
    });
    main.querySelector<HTMLInputElement>('input[name=valor]')?.addEventListener('change', (e) => {
      valor = lerValorEmReais((e.target as HTMLInputElement).value);
      desenhar(valor ? '' : 'Valor inválido. Use, por exemplo, 7,50.');
    });
    // Guarda o @ sem redesenhar a cada letra.
    main.querySelector<HTMLInputElement>('input[name=arroba]')?.addEventListener('change', (e) => {
      arroba = (e.target as HTMLInputElement).value.trim().replace(/^@+/, '');
      desenhar();
    });
    main.querySelector<HTMLInputElement>('input[name=nome]')?.addEventListener('input', (e) => {
      nomePagador = (e.target as HTMLInputElement).value;
    });
    main.querySelector('[data-copiar]')?.addEventListener('click', async (e) => {
      const b = e.currentTarget as HTMLButtonElement;
      try {
        await navigator.clipboard.writeText(codigo);
        b.textContent = 'Copiado! Cole no app do banco';
      } catch {
        window.prompt('Copie o Pix:', codigo);
      }
    });
    main.querySelector<HTMLFormElement>('.apoie-aviso')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.currentTarget as HTMLFormElement;
      const usuario = (f.elements.namedItem('arroba') as HTMLInputElement).value.trim();
      const nome = (f.elements.namedItem('nome') as HTMLInputElement).value.trim();
      if (!usuario || !nome) return void (main.querySelector('.apoie-status')!.textContent = 'Preencha o @ e o nome que aparece no Pix.');
      const botao = f.querySelector<HTMLButtonElement>('button[type=submit]')!;
      botao.disabled = true;
      try {
        const turnstile = await desafio(f.querySelector<HTMLElement>('.apoie-desafio')!);
        const r = await fetch(`${BASE_API}apoie/aviso`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ username: usuario, valorCentavos: valor, nomePagador: nome, turnstile }),
        });
        const j = (await r.json().catch(() => ({}))) as { ok?: boolean; mensagem?: string };
        arroba = usuario.replace(/^@+/, '');
        desenhar(j.mensagem ?? (j.ok ? 'Aviso enviado.' : 'Não deu agora. Tente de novo.'), !!j.ok);
      } catch (err) {
        botao.disabled = false;
        main.querySelector('.apoie-status')!.textContent = (err as Error).message;
      }
    });
  }
  desenhar();
};
