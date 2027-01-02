import { describe, expect, it } from 'vitest';
import { conviteParaVincular, jogadorEmUso, linkParaONavegador, mostraConvite, noInstagram, voltaSegura } from '../src/contaRegras.js';
import { contaDaLiga } from '@liga/shared';

/** Conta da Liga no site (ADR-0190). */
const ANDROID_IG = 'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 Instagram 360.0.0.0 Android';
const IPHONE_IG = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 360.0.0.0';
const CHROME = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';

describe('Conta da Liga no site (ADR-0190)', () => {
  it('só vale a partir da T5', () => {
    expect(contaDaLiga(4)).toBe(false);
    expect(contaDaLiga(5)).toBe(true);
  });

  it('reconhece o navegador do Instagram (onde o Google não deixa entrar)', () => {
    expect(noInstagram(ANDROID_IG)).toBe(true);
    expect(noInstagram(IPHONE_IG)).toBe(true);
    expect(noInstagram(CHROME)).toBe(false);
  });

  it('no Android, "abra no navegador" abre o mesmo endereço no Chrome; no iPhone, ensina o caminho', () => {
    const link = linkParaONavegador(ANDROID_IG, 'https://varzeaodamata.com.br/#/entrar')!;
    expect(link).toMatch(/^intent:\/\/varzeaodamata\.com\.br\/#\/entrar#Intent;scheme=https;package=com\.android\.chrome;/);
    expect(link).toContain(`S.browser_fallback_url=${encodeURIComponent('https://varzeaodamata.com.br/#/entrar')}`);
    expect(linkParaONavegador(IPHONE_IG, 'https://varzeaodamata.com.br/#/entrar')).toBeNull();
  });

  it('volta só para páginas do próprio site', () => {
    expect(voltaSegura('#/jogador/7')).toBe('#/jogador/7');
    expect(voltaSegura('https://golpe.com')).toBeUndefined();
    expect(voltaSegura('#/x"><script>')).toBeUndefined();
  });

  it('depois de entrar: Jogador do link, senão o que o aparelho já usava, senão o primeiro da Conta', () => {
    const js = [
      { jogadorId: '7', username: 'a' },
      { jogadorId: '8', username: 'b' },
    ];
    expect(jogadorEmUso(js, '8', '9')).toBe('9');
    expect(jogadorEmUso(js, '8')).toBe('8');
    expect(jogadorEmUso(js, '99')).toBe('7');
    expect(jogadorEmUso([], null)).toBeNull();
  });

  it('o convite fala da Conta da T5 em diante e do navegador antes dela', () => {
    expect(conviteParaVincular('ana', true)).toContain('Vincule o @ana à sua Conta da Liga para');
    expect(conviteParaVincular('ana', true)).not.toContain('navegador');
    expect(conviteParaVincular('ana', false)).toContain('Vincule o @ana a este navegador para');
  });
  it('o convite do Técnico fala de cuidar do Time, não de transferência (ADR-0238)', () => {
    expect(conviteParaVincular('ana', true, true)).toContain('à sua Conta da Liga para cuidar do Time por aqui');
    expect(conviteParaVincular('ana', true, true)).not.toContain('transferência');
  });
});

describe('convite na página de outro Jogador', () => {
  it('com Conta, dá para vincular outro @ mesmo já tendo um em uso', () => {
    expect(mostraConvite('1', '2', true)).toBe(true);
  });
  it('sem Conta, é um Jogador por navegador', () => {
    expect(mostraConvite('1', '2', false)).toBe(false);
    expect(mostraConvite(null, '2', false)).toBe(true);
  });
  it('na página do Jogador em uso não há convite', () => {
    expect(mostraConvite('1', '1', true)).toBe(false);
  });
});
