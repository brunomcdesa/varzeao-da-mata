/**
 * A página do painel: HTML único, sem biblioteca e sem fonte de fora. Busca /audiencia.json e
 * desenha tudo com `textContent` (nunca innerHTML com dado), então um nome estranho vindo do
 * banco não vira código. O Instagram aparece como "em breve" até o job de insights existir.
 */
export const PAGINA = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Painel de audiência · Varzeão da Mata</title>
<style>
:root{--mata:#132a1c;--mata-media:#1c3d27;--mata-clara:#2a5934;--cal:#efe8d6;--cal-fraca:#b9c4b2;--placa:#f3e6c9;--tinta:#24170e;--tinta-fraca:#6b5640;--madeira:#7a4e2d;--amarelo:#f2b705;--sobe:#7fd06b;--desce:#ff8f6b;--grama:#4d8a35}
*{box-sizing:border-box}
body{margin:0;background:var(--mata);color:var(--cal);font:16px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
header{padding:20px 16px 8px;max-width:1040px;margin:0 auto}
h1{margin:0;font-size:28px;letter-spacing:.5px;color:var(--amarelo)}
.sub{color:var(--cal-fraca);font-size:13px}
main{max-width:1040px;margin:0 auto;padding:8px 16px 48px}
section{margin-top:28px}
h2{font-size:20px;margin:0 0 10px;color:var(--cal);border-bottom:3px solid var(--madeira);padding-bottom:4px}
.cartoes{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.cartao{background:var(--placa);color:var(--tinta);padding:10px 12px;border:3px solid var(--madeira)}
.cartao b{display:block;font-size:26px;line-height:1.1}
.cartao span{font-size:12px;color:var(--tinta-fraca)}
.painel{background:var(--mata-media);border:2px solid var(--mata-clara);padding:12px;margin-top:10px;overflow-x:auto}
.painel h3{margin:0 0 8px;font-size:14px;color:var(--cal-fraca);font-weight:normal}
.duas{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px}
table{width:100%;border-collapse:collapse;font-size:14px}
th,td{text-align:left;padding:4px 8px;border-bottom:1px solid var(--mata-clara);white-space:nowrap}
th{color:var(--cal-fraca);font-weight:normal}
td.n,th.n{text-align:right}
.aviso{color:var(--cal-fraca);font-size:12px;margin-top:8px}
.como{color:var(--cal-fraca);font-size:13px;margin-top:10px;line-height:1.5}
.como b{color:var(--cal)}
.vazio{color:var(--cal-fraca);font-style:italic}
.breve{border:2px dashed var(--madeira);padding:14px;color:var(--cal-fraca)}
svg{display:block;width:100%;height:auto}
svg text{fill:var(--cal-fraca);font:11px ui-monospace,monospace}
svg text.valor{fill:var(--cal);font-size:11px}
.barra{fill:var(--grama)}.barra.aberta{fill:var(--amarelo)}
details{border-top:1px solid var(--mata-clara)}
details:first-of-type{border-top:0}
summary{cursor:pointer;padding:8px 4px;list-style:none;display:flex;gap:12px;flex-wrap:wrap;align-items:baseline}
summary::-webkit-details-marker{display:none}
summary::before{content:'▸';color:var(--amarelo)}
details[open]>summary::before{content:'▾'}
summary b{color:var(--cal)}
summary span{color:var(--cal-fraca);font-size:13px}
details table{margin:0 0 8px}
#erro{background:var(--desce);color:var(--tinta);padding:10px;margin:12px 16px;display:none}
</style>
</head>
<body>
<header><h1>Painel de audiência</h1><div class="sub" id="gerado">carregando…</div></header>
<div id="erro"></div>
<main id="raiz"></main>
<script>
(function(){
var NS='http://www.w3.org/2000/svg';
function h(tag,attrs){var e=document.createElement(tag);if(attrs)for(var k in attrs){if(k==='class')e.className=attrs[k];else e.setAttribute(k,attrs[k]);}
  for(var i=2;i<arguments.length;i++){var c=arguments[i];if(c==null)continue;e.appendChild(typeof c==='string'||typeof c==='number'?document.createTextNode(String(c)):c);}return e;}
var nf=new Intl.NumberFormat('pt-BR');
function n(v){return nf.format(v);}
function dec(v){return String(v).replace('.',',');}
function dataBr(iso){var p=String(iso).slice(0,10).split('-');return p[2]+'/'+p[1];}
var SEMANA=['dom','seg','ter','qua','qui','sex','sáb'];
function diaDaSemana(iso){return SEMANA[new Date(String(iso).slice(0,10)+'T12:00:00Z').getUTCDay()];}
var nomesDePais=null;try{nomesDePais=new Intl.DisplayNames(['pt-BR'],{type:'region'});}catch(e){}
function pais(c){if(nomesDePais&&/^[A-Za-z]{2}$/.test(c)){try{var x=nomesDePais.of(c.toUpperCase());if(x)return x;}catch(e){}}return c;}
function bonito(codigo){return String(codigo).replace(/[-_]+/g,' ');}
function cartao(valor,rotulo){return h('div',{class:'cartao'},h('b',null,valor),h('span',null,rotulo));}
function tabela(cabecalho,linhas,numericas){
  if(!linhas.length)return h('div',{class:'vazio'},'Ainda sem dados.');
  var t=h('table'),tr=h('tr');
  cabecalho.forEach(function(c,i){tr.appendChild(h('th',{class:numericas.indexOf(i)>=0?'n':''},c));});
  t.appendChild(h('thead',null,tr));
  var tb=h('tbody');
  linhas.forEach(function(l){var r=h('tr');l.forEach(function(c,i){var td=h('td',{class:numericas.indexOf(i)>=0?'n':''},c&&c.texto!==undefined?c.texto:c);if(c&&c.dica)td.setAttribute('title',c.dica);r.appendChild(td);});tb.appendChild(r);});
  t.appendChild(tb);return t;
}
function barras(itens,altura,largura){
  // itens: [{rotulo, valor, aberta}]. Mostra o valor em cima de cada barra (de tantas em tantas, se forem muitas).
  if(!itens.length)return h('div',{class:'vazio'},'Ainda sem dados.');
  var L=largura||720,A=altura||190,topo=20,base=A-18,max=Math.max.apply(null,itens.map(function(i){return i.valor;}).concat([1]));
  var passo=itens.length>14?Math.ceil(itens.length/10):1;
  var svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 '+L+' '+A);svg.setAttribute('role','img');
  var larg=L/itens.length;
  function texto(x,y,t,ancora,classe){var tx=document.createElementNS(NS,'text');tx.setAttribute('x',String(x));tx.setAttribute('y',String(y));tx.setAttribute('text-anchor',ancora);if(classe)tx.setAttribute('class',classe);tx.textContent=t;svg.appendChild(tx);}
  itens.forEach(function(it,i){
    var alt=Math.max(it.valor>0?2:0,Math.round((it.valor/max)*(base-topo)));
    var r=document.createElementNS(NS,'rect');r.setAttribute('x',String(i*larg+Math.min(1,larg*.1)));r.setAttribute('y',String(base-alt));
    r.setAttribute('width',String(Math.max(1,larg-Math.min(2,larg*.2))));r.setAttribute('height',String(alt));r.setAttribute('class','barra'+(it.aberta?' aberta':''));
    var t=document.createElementNS(NS,'title');t.textContent=it.rotulo+': '+n(it.valor);r.appendChild(t);svg.appendChild(r);
    var mostra=(i%passo===0)||i===itens.length-1;
    if(mostra){texto(i*larg+larg/2,base-alt-4,n(it.valor),'middle','valor');texto(i*larg+larg/2,A-3,it.rotulo,'middle');}
  });
  return svg;
}
function caixa(titulo,conteudo,nota){var d=h('div',{class:'painel'},h('h3',null,titulo),conteudo);if(nota)d.appendChild(h('div',{class:'aviso'},nota));return d;}
function como(){var d=h('div',{class:'como'});for(var i=0;i<arguments.length;i++){d.appendChild(arguments[i]);}return d;}
function par(rotulo,texto){return h('div',null,h('b',null,rotulo+' '),texto);}

function desenhar(d){
  var raiz=document.getElementById('raiz');raiz.textContent='';
  document.getElementById('gerado').textContent='Gerado em '+new Date(d.geradoEm).toLocaleString('pt-BR')+' · números aproximados, só agregados';

  // ---- Site
  var s=d.site,r=s.resumo;
  var sec=h('section',null,h('h2',null,'Site e App'));
  var nota30=r.diasCobertos<30&&r.primeiroDia?' (só '+r.diasCobertos+' dias de dados, desde '+dataBr(r.primeiroDia)+')':'';
  var ate=r.ultimoDia?' até '+dataBr(r.ultimoDia):'';
  sec.appendChild(h('div',{class:'cartoes'},
    cartao(n(r.visitas7d),'visitas nos últimos 7 dias'+ate),
    cartao(n(r.visitas30d),'visitas em 30 dias'+nota30),
    cartao(n(r.paginas30d),'telas carregadas em 30 dias'+nota30),
    cartao(r.melhorDia?n(r.melhorDia.visitas):'—',r.melhorDia?'melhor dia ('+dataBr(r.melhorDia.dia)+')':'melhor dia')));
  var graf=caixa('Visitas por dia (a altura de cada barra é o total do dia; amarelo = dia que ainda pode ser corrigido)',
    barras(s.serie.map(function(l){return{rotulo:dataBr(l.dia),valor:l.visitas,aberta:!l.fechado};})));
  graf.appendChild(como(
    par('Visita:','é quando alguém chega ao site vindo de fora, por um link do Instagram, digitando o endereço ou abrindo o App instalado. Passear pelas telas depois de entrar não soma de novo. A mesma pessoa pode voltar em outro momento e contar outra vez, então visitas não são pessoas.'),
    par('Tela carregada:','cada vez que uma tela do site é aberta. Sempre é maior que as visitas, porque cada visita costuma abrir várias telas.'),
    par('Dia e precisão:','o dia é contado em UTC (3 h à frente de Brasília) e o Cloudflare estima por amostragem, então os números são aproximados.')));
  sec.appendChild(graf);
  sec.appendChild(h('div',{class:'duas'},
    caixa('De onde vêm (30 dias)',tabela(['Origem','Visitas','Telas'],s.origens.map(function(l){return[{texto:l.nome,dica:l.hosts?l.hosts.join(', '):undefined},n(l.visitas),n(l.paginas)];}),[1,2]),'"Direto" = digitou o endereço, abriu o App instalado ou veio de um link que não informa a origem (por isso o Instagram pode estar subestimado). Passe o mouse sobre um canal para ver os endereços juntados. O próprio site não entra.'),
    caixa('Países (30 dias)',tabela(['País','Visitas','Telas'],s.paises.map(function(l){return[pais(l.nome),n(l.visitas),n(l.paginas)];}),[1,2]))));
  raiz.appendChild(sec);

  // ---- Ao Vivo
  var a=d.aoVivo;
  var sv=h('section',null,h('h2',null,'Ao Vivo'));
  sv.appendChild(h('div',{class:'cartoes'},
    cartao(n(a.resumo.partidasMedidas),'partidas com público'),
    cartao(n(a.resumo.maiorPico),'maior pico (ao mesmo tempo)'),
    cartao(dec(a.resumo.mediaDosPicos),'pico médio por partida'),
    cartao(n(a.resumo.entradas),'entradas na sala')));
  var porDia={},ordem=[];
  a.partidas.forEach(function(p){if(!porDia[p.dia]){porDia[p.dia]=[];ordem.push(p.dia);}porDia[p.dia].push(p);});
  var lista=h('div');
  if(!ordem.length)lista.appendChild(h('div',{class:'vazio'},'Ainda sem dados.'));
  ordem.forEach(function(dia,idx){
    var ps=porDia[dia];
    var pico=Math.max.apply(null,ps.map(function(p){return p.pico;})),ent=ps.reduce(function(t,p){return t+p.entradas;},0);
    var det=h('details',idx===0?{open:''}:null);
    det.appendChild(h('summary',null,h('b',null,dataBr(dia)+' ('+diaDaSemana(dia)+')'),h('span',null,ps.length+' partidas · maior pico '+pico+' · '+n(ent)+' entradas')));
    det.appendChild(tabela(['Jogo','Rodada','Pico','Média','Entradas'],ps.map(function(p){return[(p.mandante||'?')+' × '+(p.visitante||'?'),(p.temporada?'T'+p.temporada+' · ':'')+(p.nomeRodada||''),n(p.pico),dec(p.media),n(p.entradas)];}),[2,3,4]));
    lista.appendChild(det);
  });
  sv.appendChild(caixa('Por dia de jogo (toque num dia para abrir ou fechar)',lista,
    'Só entram partidas em que alguém abriu o Ao Vivo. "Pico" é o maior número de pessoas ao mesmo tempo; "Média" vai da primeira conexão até o fim da sala; "Entradas" conta reconexões.'));
  raiz.appendChild(sv);

  // ---- Participação
  var p=d.participacao;
  var sp=h('section',null,h('h2',null,'Participação'));
  sp.appendChild(h('div',{class:'cartoes'},
    cartao(n(p.jogadores),'jogadores inscritos'),
    cartao(n(p.engajados.jogadores),'engajados nos últimos '+p.engajados.dias+' dias (provisório)'),
    cartao(n(p.ativos.jogadores),'escalados nos últimos '+p.ativos.dias+' dias')));
  sp.appendChild(h('div',{class:'aviso'},'Escalado = a liga o colocou em campo (acontece sozinho, por isso é quase todo mundo). Engajado = fez algo por conta própria: votou, palpitou, confirmou Presença, comprou, pediu troca ou convidou. A definição final de "ativo" é do dono da liga.'));
  sp.appendChild(h('div',{class:'duas'},
    caixa('Novas inscrições por semana (o número é o total da semana)',barras(p.inscricoesPorSemana.map(function(l){return{rotulo:dataBr(l.semana),valor:l.jogadores};}),150,360),'Cada barra é uma semana, começando na segunda (horário de Brasília).'),
    caixa('Votos do Craque por rodada',tabela(['Rodada','Votos','Instagram','Site'],p.votos.map(function(v){return['T'+v.temporada+' · '+v.nomeRodada,n(v.votos),n(v.pelaInstagram),n(v.peloSite)];}),[1,2,3]))));
  raiz.appendChild(sp);

  // ---- Uso do jogo
  var u=d.uso,m=u.moedas,t=u.tecnicos,e=u.elenco,c=u.capitao,ap=u.app;
  var su=h('section',null,h('h2',null,'Uso do jogo (últimos '+u.dias+' dias)'));
  su.appendChild(h('div',{class:'cartoes'},
    cartao(n(m.gastas),'moedas gastas na Loja'),
    cartao(n(m.compradores),'jogadores que compraram ('+n(m.compras)+' compras)'),
    cartao(n(m.palpitadores),'jogadores que palpitaram ('+n(m.palpites)+' palpites)'),
    cartao(n(t.ativos)+' de '+n(t.times),'Times com Técnico ativo')));
  su.appendChild(h('div',{class:'duas'},
    caixa('Moedas e Loja',tabela(['Medida','Valor'],[
      ['Moedas ganhas',n(m.ganhas)],['Moedas gastas',n(m.gastas)],['Compras',n(m.compras)],['Jogadores que compraram',n(m.compradores)],
      ['Palpites',n(m.palpites)],['Jogadores que palpitaram',n(m.palpitadores)],['Conquistas ganhas',n(m.conquistas)],
      ['Itens comprados (desde o começo)',n(m.itensComprados)],['Jogadores com algum item',n(m.jogadoresComItens)]],[1]),
      'Moedas ganhas = salário, gols, prêmios etc. (sem contar compras).'),
    caixa('Itens mais comprados (desde o começo)',tabela(['Item','Jogadores'],m.topItens.map(function(i){return[bonito(i.item),n(i.jogadores)];}),[1]))));
  su.appendChild(h('div',{class:'duas'},
    caixa('Técnicos',tabela(['Medida','Valor'],[
      ['Times com Técnico ativo',n(t.ativos)+' de '+n(t.times)],['Pedidos para ser Técnico',n(t.pedidosParaSerTecnico)],
      ['Pedidos de transferência decididos por Técnicos',n(t.decisoesDePedidos)],['Convites feitos por Técnicos',n(t.convitesFeitos)],['Trocas casadas propostas por Técnicos',n(t.trocasCasadasFeitas)]],[1]),
      'Conta o que os Técnicos fizeram no período, inclusive quem já saiu do cargo.'),
    caixa('Elenco: transferências, convites e trocas',tabela(['Medida','Valor'],[
      ['Pedidos de transferência',n(e.pedidosDeTransferencia)+' ('+n(e.transferenciasAceitas)+' aceitos)'],['Convites',n(e.convites)+' ('+n(e.convitesAceitos)+' aceitos)'],
      ['Trocas casadas',n(e.trocasCasadas)+' ('+n(e.trocasCasadasFeitas)+' feitas)'],['Transferências pelo comentário',n(e.transferenciasPeloComentario)],['Na fila de espera agora',n(e.filaDeEspera)]],[1]))));
  su.appendChild(h('div',{class:'duas'},
    caixa('Presença e Capitão',tabela(['Medida','Valor'],[
      ['Jogadores que confirmaram Presença',n(c.jogadoresConfirmaramPresenca)],['Confirmações de Presença',n(c.confirmacoesDePresenca)],
      ['Posturas escolhidas',n(c.posturasEscolhidas)],['Chamadas da Presença feitas',n(c.chamadasDaPresenca)],['Gritos da Temporada escolhidos',n(c.gritosEscolhidos)]],[1])),
    caixa('App instalado',tabela(['Medida','Valor'],[
      ['Aparelhos com Avisos ligados',n(ap.aparelhosComAvisos)],['…já ligados a um Jogador',n(ap.aparelhosComJogador)]],[1]),
      'Aparelhos são celulares ou navegadores que aceitaram receber Avisos; não são pessoas.')));
  raiz.appendChild(su);

  // ---- Apoios (ADR-0167): só somados, sem @ nem valor de cada pessoa.
  var ap2=d.apoios;
  if(ap2){
    var reais=function(c){return (c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});};
    var sa=h('section',null,h('h2',null,'Apoios (Pix)'));
    var nomeT=ap2.temporada?'T'+ap2.temporada:'Temporada';
    sa.appendChild(h('div',{class:'cartoes'},
      cartao(reais(ap2.temporadaAtual.arrecadadoCentavos),'arrecadado na '+nomeT),
      cartao(n(ap2.temporadaAtual.apoiadores),'Apoiadores na '+nomeT+' ('+n(ap2.temporadaAtual.apoios)+' Apoios)'),
      cartao(reais(ap2.total.arrecadadoCentavos),'arrecadado desde o início'),
      cartao(ap2.total.apoios?reais(ap2.total.ticketMedioCentavos):'—','valor médio por Apoio')));
    var gap=caixa('Apoios aprovados por dia (últimos 30 dias, horário de Brasília)',
      barras(ap2.porDia.map(function(l){return{rotulo:dataBr(l.dia),valor:l.apoios};})));
    gap.appendChild(como(
      par('Apoio:','um Pix para a Liga pela página Apoie, contado no dia em que o dono confere no extrato e aprova. Aviso ainda esperando não entra.'),
      par('Apoiador:','cada @ conta uma vez, mesmo com vários Apoios.')));
    sa.appendChild(gap);
    sa.appendChild(h('div',{class:'duas'},
      caixa('Desde o início',tabela(['Medida','Valor'],[
        ['Apoios aprovados',n(ap2.total.apoios)],['Apoiadores',n(ap2.total.apoiadores)],['Com a Faixa da Mata (R$ 30 numa Temporada)',n(ap2.comFaixa)]],[1])),
      caixa('Avisos de Pix',tabela(['Medida','Valor'],[
        ['Esperando conferência agora',n(ap2.avisos.esperando)],['Expirados em 30 dias',n(ap2.avisos.expirados30d)],['Recusados em 30 dias',n(ap2.avisos.recusados30d)]],[1]),
        'Expirado = ninguém conferiu em 7 dias. Recusado = o Pix não foi achado no extrato.')));
    raiz.appendChild(sa);
  } else {
    var sa0=h('section',null,h('h2',null,'Apoios (Pix)'));
    sa0.appendChild(h('div',{class:'breve'},'Não consegui ler os Apoios: o acesso de leitura ao banco ainda não enxerga a tabela de Apoios.'));
    raiz.appendChild(sa0);
  }

  // ---- Instagram
  var si=h('section',null,h('h2',null,'Instagram'));
  si.appendChild(h('div',{class:'breve'},'Em breve. '+d.instagram.motivo));
  raiz.appendChild(si);
}

fetch('audiencia.json',{credentials:'same-origin',cache:'no-store'}).then(function(r){
  if(!r.ok)throw new Error('O painel respondeu '+r.status);return r.json();
}).then(desenhar).catch(function(e){var x=document.getElementById('erro');x.style.display='block';x.textContent='Não consegui carregar os números. '+e.message;document.getElementById('gerado').textContent='';});
})();
</script>
</body>
</html>
`;
