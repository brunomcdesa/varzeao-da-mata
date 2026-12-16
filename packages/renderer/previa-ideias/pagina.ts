import j400 from '@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2';
import p700 from '@fontsource/pixelify-sans/files/pixelify-sans-latin-700-normal.woff2';
import { boneco, uniforme } from '../src/apresentacao.js';
import { cenario } from '../src/cenario.js';
import { COLUNAS, COR, LINHAS, Pincel } from '../src/pixel.js';
import { quadroDaComemoracao } from '../src/sprites.js';
import { veu } from '../src/video.js';
import f3d from './gol.jpg';

const D = '"Jersey 10"', T = '"Pixelify Sans"';
async function main() {
  for (const [f, u, p] of [['Jersey 10', j400, '400'], ['Pixelify Sans', p700, '700']] as const) {
    const ff = new FontFace(f, `url(${u})`, { weight: p }); await ff.load(); document.fonts.add(ff);
  }
  const img = new Image(); img.src = f3d; await img.decode();
  const E = 4 / 3;
  const folha = document.createElement('canvas'); folha.width = 3 * 360 + 40; folha.height = 2 * 640 + 30;
  const fc = folha.getContext('2d')!; fc.fillStyle = '#0d0d0d'; fc.fillRect(0, 0, folha.width, folha.height);
  const cartelas: ((p: Pincel) => void)[] = [];
  const titulo = (p: Pincel, s: string) => { p.tabua(17, 40, 236, 36); p.texto(s, 135, 58, p.caber(s, 216, 26, D), D, COR.amarelo, { contorno: COR.contorno }); };
  const linha = (p: Pincel, s: string, y: number, tam = 13, cor: string = COR.placa) => p.texto(s, 135, y, p.caber(s, 238, tam, T, 700), T, cor, { peso: 700 });
  const caixa = (p: Pincel, y: number, n: string, a: string) => { p.tabua(14, y, 242, 58); p.texto(n, 135, y + 20, p.caber(n, 222, 22, D), D, COR.amarelo, { contorno: COR.contorno }); p.texto(a, 135, y + 42, p.caber(a, 222, 11, T, 700), T, COR.placa, { peso: 700 }); };

  cartelas.push((p) => { // abertura
    p.texto('A Liga é', 135, 130, 44, D, COR.placa, { contorno: COR.contorno });
    p.texto('de vocês', 135, 170, 44, D, COR.amarelo, { contorno: COR.contorno });
    p.tabua(30, 215, 210, 50); p.texto('Mande sua ideia', 135, 240, p.caber('Mande sua ideia', 190, 30, D), D, '#FFFFFF', { contorno: COR.contorno });
    (['ONC', 'CAP', 'TUC'] as const).forEach((t, i) => boneco(p, i === 1 ? 'FRENTE_PARADO' : 'FRENTE_CORRE_A', uniforme(t, 'ATA', 'a' + i), 40 + i * 70, 310, 4));
    linha(p, 'O que falta no Varzeão?', 420, 15);
  });
  cartelas.push((p) => { // 3D
    titulo(p, 'Liga em 3D?');
    p.r(33, 90, 204, 299, COR.contorno);
    const h = img.width * (295 / 200);
    p.ctx.imageSmoothingEnabled = true;
    p.ctx.drawImage(img, 0, Math.max(0, (img.height - h) / 2), img.width, Math.min(h, img.height), 35 * p.px, 92 * p.px, 200 * p.px, 295 * p.px);
    linha(p, 'É só um teste, nada decidido.', 412);
    linha(p, '3D ou pixel? Comenta!', 436, 16, COR.amarelo);
  });
  cartelas.push((p) => { // comemorações
    titulo(p, 'Comemorações viajadas');
    linha(p, 'Até onde a gente pode ir?', 94);
    (['ONC', 'ARA', 'JAC', 'SAG'] as const).forEach((t, i) => {
      const q = quadroDaComemoracao((['AVIAOZINHO', 'MORTAL', 'CORACAO', 'DANCINHA'] as const)[i]!, 0.45, t);
      boneco(p, q.pose, uniforme(t, 'ATA', 'b' + i), 45 + (i % 2) * 130, 130 + Math.floor(i / 2) * 85 - q.pulo, 4);
    });
    caixa(p, 310, 'Foguete? Disco voador?', 'Onça montada? Churrasco no campo?');
    linha(p, 'Qual você queria fazer no gol?', 410, 15, COR.amarelo);
  });
  cartelas.push((p) => { // outras
    titulo(p, 'Outras ideias');
    caixa(p, 110, 'Copa das Regiões', 'Seleções do Brasil entre as Temporadas');
    caixa(p, 182, 'Desafio de pênaltis', 'Você bate no site, contra o goleiro');
    caixa(p, 254, 'Ranking de Torcidas', 'A torcida mais presente aparece');
    linha(p, 'Nada disso está prometido.', 350);
    linha(p, 'Qual você quer primeiro?', 382, 16, COR.amarelo);
  });
  cartelas.push((p) => { // chamada
    titulo(p, 'Comenta aqui');
    caixa(p, 110, '1. Sua ideia', 'Pode ser maluca, a gente lê');
    caixa(p, 182, '2. Curta as dos outros', 'As mais curtidas entram na conversa');
    caixa(p, 254, '3. Discorda? Responde', 'Fale o porquê, com respeito');
    linha(p, 'Este Reels fica fixado no perfil.', 358);
    boneco(p, 'FRENTE_PARADO', uniforme('ONC', 'MEI', 'z'), 111, 385, 4);
  });

  cartelas.forEach((desenha, i) => {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
    const x = c.getContext('2d')!; const p = new Pincel(x); x.imageSmoothingEnabled = false;
    x.drawImage(cenario(), 0, 0, COLUNAS * p.px, LINHAS * p.px); veu(p, 0.84); desenha(p);
    fc.drawImage(c, 10 + (i % 3) * 370, 10 + Math.floor(i / 3) * 650, 360, 640);
  });
  (window as any).pronto = folha.toDataURL('image/jpeg', 0.92);
}
void main().catch((e) => console.log('ERRO ' + (e?.stack ?? e)));
