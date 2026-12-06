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
.vazio{color:var(--cal-fraca);font-style:italic}
.breve{border:2px dashed var(--madeira);padding:14px;color:var(--cal-fraca)}
svg{display:block;width:100%;height:auto}
svg text{fill:var(--cal-fraca);font:11px ui-monospace,monospace}
.barra{fill:var(--grama)}.barra.aberta{fill:var(--amarelo)}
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
function dataBr(iso){var p=String(iso).slice(0,10).split('-');return p[2]+'/'+p[1];}
function cartao(valor,rotulo){return h('div',{class:'cartao'},h('b',null,valor),h('span',null,rotulo));}
function tabela(cabecalho,linhas,numericas){
  if(!linhas.length)return h('div',{class:'vazio'},'Ainda sem dados.');
  var t=h('table'),tr=h('tr');
  cabecalho.forEach(function(c,i){tr.appendChild(h('th',{class:numericas.indexOf(i)>=0?'n':''},c));});
  t.appendChild(h('thead',null,tr));
  var tb=h('tbody');
  linhas.forEach(function(l){var r=h('tr');l.forEach(function(c,i){r.appendChild(h('td',{class:numericas.indexOf(i)>=0?'n':''},c));});tb.appendChild(r);});
  t.appendChild(tb);return t;
}
function barras(itens,altura,largura){
  // itens: [{rotulo, valor, aberta}]
  if(!itens.length)return h('div',{class:'vazio'},'Ainda sem dados.');
  var L=largura||720,A=altura||160,base=A-18,max=Math.max.apply(null,itens.map(function(i){return i.valor;}).concat([1]));
  var svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 '+L+' '+A);svg.setAttribute('role','img');
  var larg=L/itens.length;
  itens.forEach(function(it,i){
    var alt=Math.max(it.valor>0?2:0,Math.round((it.valor/max)*(base-14)));
    var r=document.createElementNS(NS,'rect');r.setAttribute('x',String(i*larg+Math.min(1,larg*.1)));r.setAttribute('y',String(base-alt));
    r.setAttribute('width',String(Math.max(1,larg-Math.min(2,larg*.2))));r.setAttribute('height',String(alt));r.setAttribute('class','barra'+(it.aberta?' aberta':''));
    var t=document.createElementNS(NS,'title');t.textContent=it.rotulo+': '+n(it.valor);r.appendChild(t);svg.appendChild(r);
  });
  [0,Math.floor(itens.length/2),itens.length-1].forEach(function(i,k){
    if(!itens[i])return;var tx=document.createElementNS(NS,'text');tx.setAttribute('x',String(i*larg));tx.setAttribute('y',String(A-3));
    tx.setAttribute('text-anchor',k===0?'start':k===1?'middle':'end');tx.textContent=itens[i].rotulo;svg.appendChild(tx);
  });
  var m=document.createElementNS(NS,'text');m.setAttribute('x','0');m.setAttribute('y','10');m.textContent='máx. '+n(max);svg.appendChild(m);
  return svg;
}
function caixa(titulo,conteudo,nota){var d=h('div',{class:'painel'},h('h3',null,titulo),conteudo);if(nota)d.appendChild(h('div',{class:'aviso'},nota));return d;}

function desenhar(d){
  var raiz=document.getElementById('raiz');raiz.textContent='';
  document.getElementById('gerado').textContent='Gerado em '+new Date(d.geradoEm).toLocaleString('pt-BR')+' · números de estimativa, só agregados';

  // ---- Site
  var s=d.site,r=s.resumo;
  var sec=h('section',null,h('h2',null,'Site e App'));
  sec.appendChild(h('div',{class:'cartoes'},
    cartao(n(r.visitas7d),'visitas nos últimos 7 dias'),
    cartao(n(r.visitas30d),'visitas em 30 dias'),
    cartao(n(r.paginas30d),'páginas carregadas em 30 dias'),
    cartao(r.melhorDia?n(r.melhorDia.visitas):'—',r.melhorDia?'melhor dia ('+dataBr(r.melhorDia.dia)+')':'melhor dia')));
  sec.appendChild(caixa('Visitas por dia (últimos 90 dias; amarelo = dia ainda pode mudar)',
    barras(s.serie.map(function(l){return{rotulo:dataBr(l.dia),valor:l.visitas,aberta:!l.fechado};})),
    'Visita não é pessoa única. O dia segue o horário UTC (3 h à frente de Brasília). O Cloudflare mede por amostragem.'));
  sec.appendChild(h('div',{class:'duas'},
    caixa('De onde vêm (30 dias)',tabela(['Origem','Visitas','Páginas'],s.origens.map(function(l){return[l.nome,n(l.visitas),n(l.paginas)];}),[1,2]),'"Direto" = digitou o endereço, abriu o App instalado ou veio de um link sem origem. Cliques dentro do próprio site não entram.'),
    caixa('Países (30 dias)',tabela(['País','Visitas','Páginas'],s.paises.map(function(l){return[l.nome,n(l.visitas),n(l.paginas)];}),[1,2]))));
  raiz.appendChild(sec);

  // ---- Ao Vivo
  var a=d.aoVivo;
  var sv=h('section',null,h('h2',null,'Ao Vivo'));
  sv.appendChild(h('div',{class:'cartoes'},
    cartao(n(a.resumo.partidasMedidas),'partidas com público'),
    cartao(n(a.resumo.maiorPico),'maior pico (ao mesmo tempo)'),
    cartao(String(a.resumo.mediaDosPicos).replace('.',','),'pico médio por partida'),
    cartao(n(a.resumo.entradas),'entradas na sala')));
  sv.appendChild(caixa('Por partida (mais recentes primeiro)',
    tabela(['Quando','Jogo','Pico','Média','Entradas'],a.partidas.map(function(p){
      return[dataBr(p.fim),(p.mandante||'?')+' × '+(p.visitante||'?')+(p.temporada?' · T'+p.temporada+(p.rodada?' R'+p.rodada:''):''),n(p.pico),String(p.media).replace('.',','),n(p.entradas)];}),[2,3,4]),
    'Só entram partidas em que alguém abriu o Ao Vivo. "Entradas" conta reconexões; a média vai da primeira conexão até o fim da sala.'));
  raiz.appendChild(sv);

  // ---- Participação
  var p=d.participacao;
  var sp=h('section',null,h('h2',null,'Participação'));
  sp.appendChild(h('div',{class:'cartoes'},
    cartao(n(p.jogadores),'jogadores inscritos'),
    cartao(n(p.ativos.jogadores),'ativos nos últimos '+p.ativos.dias+' dias (provisório)')));
  sp.appendChild(h('div',{class:'duas'},
    caixa('Novas inscrições por semana',barras(p.inscricoesPorSemana.map(function(l){return{rotulo:dataBr(l.semana),valor:l.jogadores};}),130,360),'Semana começa na segunda (horário de Brasília).'),
    caixa('Votos do Craque por rodada',tabela(['Rodada','Votos','Instagram','Site'],p.votos.map(function(v){return['T'+v.temporada+' R'+v.rodada+(v.fase==='MATA_MATA'?' (mata-mata)':''),n(v.votos),n(v.pelaInstagram),n(v.peloSite)];}),[1,2,3]))));
  sp.appendChild(h('div',{class:'aviso'},'Ativo = foi escalado ou votou no período. A definição final é do dono da liga.'));
  raiz.appendChild(sp);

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
