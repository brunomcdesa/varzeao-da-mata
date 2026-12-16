/**
 * #/loja — a Loja (ADRs 0087 e 0101). Com Vínculo: o saldo, os Itens do Jogador e o boneco dele
 * de prévia; tocar num Item mostra no boneco e o botão compra, equipa ou tira. Sem Vínculo: os
 * Itens à mostra num boneco de exemplo e o convite para vincular.
 */
import { ITEM_POR_CODIGO, temMoedas, type Carteira, type ItensEquipados, type JogadorPublico } from '@liga/shared';
import { CAIXA_DA_T5, type ComemoracaoDaT5, ALTURA_SPRITE, LARGURA_SPRITE, desenharPresente, quadroDaComemoracao, sprite, spriteDoTecnico, vestir, visualDoJogador, uniformeAgora, type GestoDoTecnico, type Pose } from '@liga/renderer';
import { atualizarCarteiraDoTopo } from '../carteiraDoTopo.js';
import { jogadores, liga } from '../dados.js';
import { temporadaDoApp } from '../instalacao.js';
import { acaoDoItem, corpoDaLoja, type EstadoDaLoja } from '../loja.js';
import { desenharIcones } from '../iconesDaLoja.js';
import { carteiraDoVinculo, enviarEscolhaDoVinculo, vinculoDisponivel } from '../meuPersonagem.js';
import { html } from '../ui.js';
import type { Pagina } from './tipos.js';

const POSES: Pose[] = ['FRENTE_PARADO', 'LADO_CORRE_A', 'COSTAS_PARADO', 'FRENTE_COMEMORA'];
/** O boneco do Técnico (ADR-0111) passa pelos gestos à beira do campo. */
const GESTOS: GestoDoTecnico[] = ['PARADO', 'VIBRA', 'MAOS_NA_CABECA', 'RECLAMA'];

/** Boneco de exemplo para quem abre sem Vínculo (uniforme de um Time, sem Itens). */
const EXEMPLO = { time: 'CAP', posicao: 'ATA', username: 'varzeaodamata' } as const;

export const paginaLoja: Pagina = async (main) => {
  const l = await liga();
  if (!temMoedas(temporadaDoApp(l) ?? 0)) {
    main.innerHTML = html`<section class="placa vazio"><h1>Loja</h1><p>A Loja abre na Temporada 3, junto com as Moedas.</p></section>`.s;
    return;
  }
  const [carteira, lista] = await Promise.all([carteiraDoVinculo(), jogadores().catch(() => [] as JogadorPublico[])]);
  const eu = carteira ? lista.find((j) => j.id === carteira.jogadorId) ?? null : null;
  // Técnico (ADR-0111): o Time dele vem dos dados da Liga.
  const timeDoTecnico = carteira?.loja?.tecnico ? l.times?.find((t) => t.tecnico?.id === carteira.jogadorId) ?? null : null;
  const tecnico = timeDoTecnico ? { time: timeDoTecnico.id, nome: `@${timeDoTecnico.tecnico!.username}`, apelido: timeDoTecnico.tecnico!.apelido ?? null } : null;
  let estado: EstadoDaLoja = estadoDe(carteira, eu, l.faseDaLoja);
  let selecionado: string | null = null;
  let quadro = 0;
  let timer = 0;

  // O boneco do dono (ou o de exemplo), sem Itens: a base da prévia e dos ícones.
  const baseDoBoneco = () =>
    eu ? visualDoJogador(eu.time, eu.posicao, `@${eu.username}`, uniformeAgora(eu.time)) : tecnico ? visualDoJogador(tecnico.time, 'ATA', tecnico.nome) : visualDoJogador(EXEMPLO.time, EXEMPLO.posicao, EXEMPLO.username);
  const desenhar = () => {
    const canvas = main.querySelector<HTMLCanvasElement>('.previa-boneco');
    if (!canvas) return;
    const c = canvas.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, canvas.width, canvas.height);
    const item = selecionado ? ITEM_POR_CODIGO.get(selecionado) : null;
    const equipados: ItensEquipados = item ? { ...estado.equipados, [item.encaixe]: item.codigo } : estado.equipados;
    if (tecnico) {
      const gesto = GESTOS[Math.floor(quadro / 10) % GESTOS.length]!;
      c.drawImage(spriteDoTecnico(gesto, tecnico.time, tecnico.nome, equipados) as CanvasImageSource, 0, 0, canvas.width, canvas.height);
      return;
    }
    const base = baseDoBoneco();
    const v = { ...base, ...(eu?.numero ? { numero: eu.numero } : {}), ...vestir(equipados, estado.goleiro) };
    // Com uma comemoração selecionada, o boneco faz ela em loop (1 s, e uma pausa).
    if (item?.encaixe === 'COMEMORACAO' && v.comemoracao) {
      const f = (quadro % 14) / 10;
      const q = quadroDaComemoracao(v.comemoracao, Math.min(1, f));
      // Abrir presente (ADR-0177): a caixa e a taça fazem parte do desenho.
      if (v.comemoracao === 'PRESENTE' && q.efeito) return desenharPresente(c, sprite(q.pose, v) as CanvasImageSource, q.efeito, canvas.width, canvas.height);
      // T5: a prancha, o celular, o neném e o peixe também.
      if (v.comemoracao in CAIXA_DA_T5 && q.efeito) return desenharPresente(c, sprite(q.pose, v) as CanvasImageSource, q.efeito, canvas.width, canvas.height, CAIXA_DA_T5[v.comemoracao as ComemoracaoDaT5], q.pulo);
      const s = canvas.width / LARGURA_SPRITE;
      c.save();
      c.translate(canvas.width / 2, canvas.height / 2 - q.pulo * s * 0.5);
      // Encolhe um pouco para o giro e o pulo caberem no quadro.
      c.scale(0.8, 0.8);
      if (q.angulo) c.rotate(q.angulo);
      if (q.espelhar) c.scale(-1, 1);
      c.drawImage(sprite(q.pose, v) as CanvasImageSource, -canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height);
      c.restore();
      return;
    }
    const pose = POSES[Math.floor(quadro / 10) % POSES.length]!;
    c.drawImage(sprite(pose, v) as CanvasImageSource, 0, 0, canvas.width, canvas.height);
  };

  const render = (aviso?: { texto: string; ok: boolean }) => {
    main.innerHTML = html`<section class="loja-pagina">
      <header class="loja-letreiro"><h1>Loja</h1>${eu ? html`<p>Vestiário de ${eu.apelido ?? `@${eu.username}`}</p>` : tecnico ? html`<p>Vestiário do Técnico ${tecnico.apelido ?? tecnico.nome}</p>` : ''}</header>
      ${carteira ? '' : html`<p class="loja-aviso">${vinculoDisponivel() ? html`Para comprar, vincule o seu personagem na página do seu Jogador (em <a href="#/jogadores">Jogadores</a>). As Moedas vêm do Salário e dos prêmios.` : 'A compra abre aqui em breve.'}</p>`}
      ${corpoDaLoja(estado, selecionado)}
    </section>`.s;
    const canvas = main.querySelector<HTMLCanvasElement>('.previa-boneco');
    if (canvas) {
      canvas.width = LARGURA_SPRITE * 8;
      canvas.height = ALTURA_SPRITE * 8;
    }
    if (aviso) {
      const p = main.querySelector<HTMLElement>('.estado-loja')!;
      p.textContent = aviso.texto;
      p.className = `estado-loja ${aviso.ok ? 'sucesso' : 'erro'}`;
    }
    // Sem Vínculo não há o que comprar: o botão some e fica só a prévia.
    if (!carteira) main.querySelector('[data-acao-loja]')?.remove();
    desenharIcones(main, baseDoBoneco(), tecnico ?? undefined);
    desenhar();
  };

  const aoClicar = async (e: MouseEvent) => {
    const alvo = e.target as HTMLElement;
    const amostra = alvo.closest<HTMLButtonElement>('button[data-item]');
    if (amostra) {
      selecionado = amostra.dataset.item === selecionado ? null : amostra.dataset.item!;
      render();
      return;
    }
    const botao = alvo.closest<HTMLButtonElement>('button[data-acao-loja]');
    const item = selecionado ? ITEM_POR_CODIGO.get(selecionado) : null;
    if (!botao || !item || !carteira) return;
    const acao = acaoDoItem(item, estado);
    botao.disabled = true;
    const r = await enviarEscolhaDoVinculo(acao.tipo === 'COMPRAR' ? 'COMPRA' : acao.tipo === 'EQUIPAR' ? 'EQUIPAR' : 'TIRAR', acao.tipo === 'TIRAR' ? item.encaixe : item.codigo);
    // Com a resposta na hora, relê a Carteira (saldo e Itens) e o topo.
    const nova = r.aplicada ? await carteiraDoVinculo() : null;
    if (nova) {
      estado = estadoDe(nova, eu, l.faseDaLoja);
      atualizarCarteiraDoTopo(nova.saldo);
    }
    render({ texto: r.mensagem, ok: r.ok });
  };
  // `main` é o mesmo em todas as páginas: o clique sai junto na limpeza.
  main.addEventListener('click', aoClicar);

  render();
  const girar = () => {
    quadro++;
    desenhar();
    timer = window.setTimeout(girar, 110);
  };
  // 10 quadros por pose (1,1 s, como antes); a comemoração usa os quadros um a um.
  timer = window.setTimeout(girar, 110);
  return () => {
    clearTimeout(timer);
    main.removeEventListener('click', aoClicar);
  };
};

function estadoDe(c: Carteira | null, eu: JogadorPublico | null, faseDaLiga: number = 1): EstadoDaLoja {
  return {
    saldo: c ? c.saldo : null,
    donos: c?.loja?.donos ?? [],
    equipados: c?.loja?.equipados ?? {},
    goleiro: c?.loja?.goleiro ?? eu?.posicao === 'GOL',
    fase: c?.loja?.fase ?? faseDaLiga,
    ...(c?.loja?.tecnico ? { tecnico: true } : {}),
  };
}
