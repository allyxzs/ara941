// Sala de monitoramento: parede de monitores de sinais vitais do modelo,
// cada um com bezel, parafusos, LED e traçado contínuo varrendo a tela.
// Sem CDN, sem fontes externas — tudo nesta página.
export const PAGINA_HTML = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ARA 941 — Avaliação Contínua de Modelos</title>
<style>
  * { box-sizing: border-box; }
  body { margin:0; background:#10181a; color:#d7e8dd; font-family:"Courier New",monospace;
    background-image:radial-gradient(circle at 50% -10%, #1c2b2e 0, #10181a 55%); }
  header { display:flex; flex-wrap:wrap; gap:14px; align-items:center; justify-content:space-between;
    padding:16px 22px 6px; }
  h1 { font-size:20px; margin:0; letter-spacing:2px; color:#c9ffe0; }
  h1 small { display:block; font-size:12px; letter-spacing:1px; color:#7fb89b; margin-top:4px; }
  .placa { background:linear-gradient(#e8e2cf,#cfc6a8); color:#33301f; padding:8px 14px; border-radius:4px;
    box-shadow:inset 0 0 0 2px #8d8464, 0 3px 8px #0009; font-size:13px; text-align:center; }
  .placa b { letter-spacing:1px; }
  #alarme { margin:10px 22px; padding:10px 14px; border:2px solid #5a2b2b; border-radius:6px;
    background:#241214; color:#ffb3b3; display:none; font-size:14px; }
  #alarme.ligado { display:block; animation:piscar 1.1s steps(2) infinite; }
  @keyframes piscar { 50% { background:#3d1518; border-color:#ff5252; } }
  .parede { display:grid; grid-template-columns:repeat(auto-fit,minmax(330px,1fr)); gap:18px; padding:12px 22px; }
  .monitor { background:linear-gradient(#3a4348,#22282c); border-radius:14px; padding:14px 14px 10px;
    box-shadow:0 10px 24px #000b, inset 0 1px 0 #ffffff33; position:relative; }
  .monitor::before, .monitor::after { content:""; position:absolute; width:9px; height:9px; border-radius:50%;
    background:radial-gradient(circle at 35% 35%, #cfd6da, #5b666d 70%); top:7px; }
  .monitor::before { left:8px; } .monitor::after { right:8px; }
  .tela { background:#0b1512; border-radius:8px; border:2px solid #060b09; overflow:hidden;
    box-shadow:inset 0 0 26px #000; }
  canvas { display:block; width:100%; height:150px; }
  .rodape-monitor { display:flex; justify-content:space-between; align-items:baseline; padding:8px 4px 2px; }
  .rotulo { font-size:12px; letter-spacing:2px; color:#9fb4a8; }
  .valor { font-size:30px; font-weight:bold; }
  .led { width:10px; height:10px; border-radius:50%; display:inline-block; margin-right:6px;
    background:#39ff88; box-shadow:0 0 8px #39ff88; }
  .led.ruim { background:#ff5252; box-shadow:0 0 8px #ff5252; }
  .inferior { display:grid; grid-template-columns:repeat(auto-fit,minmax(330px,1fr)); gap:18px; padding:4px 22px 24px; }
  .painel { background:#182124; border:1px solid #2c3a3e; border-radius:10px; padding:16px 18px; }
  .painel h2 { font-size:14px; letter-spacing:2px; margin:0 0 10px; color:#c9ffe0; }
  .painel li { margin:5px 0; font-size:13px; }
  label { display:block; font-size:13px; margin:10px 0 3px; color:#9fb4a8; }
  input[type=range] { width:100%; accent-color:#39ff88; }
  .saude { font-size:44px; font-weight:bold; }
  footer { padding:0 22px 20px; font-size:12px; color:#7d938a; }
</style>
</head>
<body>
<header>
  <h1>ARA 941 · SALA DE MONITORAMENTO
    <small>Avaliação Contínua de Modelos — qualidade vigiada depois do lançamento</small></h1>
  <div class="placa">MODELO SOB OBSERVAÇÃO<br><b id="modelo">carregando…</b><br>
    <span id="periodo"></span></div>
</header>
<div id="alarme" role="alert"></div>
<main class="parede" id="parede"></main>
<section class="inferior">
  <div class="painel">
    <h2>RELATÓRIO DE SAÚDE</h2>
    <div><span class="saude" id="saude">–</span> <span>/100 · status <b id="status">–</b></span></div>
    <p id="deriva" style="font-size:13px"></p>
    <ul id="recomendacoes"></ul>
  </div>
  <div class="painel">
    <h2>LIMIARES DE ALARME (recalcula na hora)</h2>
    <label>Acurácia mínima: <b id="v-acuracia"></b>%</label>
    <input type="range" id="lim-acuracia" min="70" max="95" step="0.5" value="85">
    <label>PSI máximo: <b id="v-psi"></b></label>
    <input type="range" id="lim-psi" min="0.05" max="0.5" step="0.01" value="0.2">
    <label>Latência máxima: <b id="v-latencia"></b> ms</label>
    <input type="range" id="lim-latencia" min="150" max="600" step="10" value="300">
    <label>Taxa de erro máxima: <b id="v-erro"></b>%</label>
    <input type="range" id="lim-erro" min="1" max="15" step="0.5" value="5">
  </div>
  <div class="painel">
    <h2>ÚLTIMOS ALERTAS</h2>
    <ul id="alertas"></ul>
  </div>
</section>
<footer id="aviso"></footer>
<script>
var TRILHAS = [
  { chave:"acuracia", rotulo:"ACURÁCIA", cor:"#39ff88", min:0.76, max:0.96,
    fmt:function(v){return (v*100).toFixed(1)+"%";}, limiar:function(l){return l.acuraciaMin;} },
  { chave:"psi", rotulo:"PSI · DERIVA", cor:"#ffd23f", min:0, max:0.4,
    fmt:function(v){return v.toFixed(3);}, limiar:function(l){return l.psiMax;} },
  { chave:"latenciaMs", rotulo:"LATÊNCIA", cor:"#37c8ff", min:120, max:400,
    fmt:function(v){return v.toFixed(0)+" ms";}, limiar:function(l){return l.latenciaMaxMs;} },
  { chave:"taxaErro", rotulo:"TAXA DE ERRO", cor:"#ff9f43", min:0, max:0.1,
    fmt:function(v){return (v*100).toFixed(1)+"%";}, limiar:function(l){return l.taxaErroMax;} }
];
var relatorio = null, fase = 0;

function montarMonitores() {
  var parede = document.getElementById("parede");
  parede.innerHTML = "";
  TRILHAS.forEach(function(t, i) {
    var m = document.createElement("div"); m.className = "monitor";
    m.innerHTML = '<div class="tela"><canvas id="tela-' + i + '" width="640" height="300"></canvas></div>' +
      '<div class="rodape-monitor"><span class="rotulo"><span class="led" id="led-' + i + '"></span>' +
      t.rotulo + '</span><span class="valor" id="valor-' + i + '" style="color:' + t.cor + '">–</span></div>';
    parede.appendChild(m);
  });
}

function desenhar() {
  if (!relatorio) return;
  fase = (fase + 0.004) % 1.15;
  TRILHAS.forEach(function(t, i) {
    var cv = document.getElementById("tela-" + i), ctx = cv.getContext("2d");
    var W = cv.width, H = cv.height, pts = relatorio.pontos;
    ctx.fillStyle = "#0b1512"; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#143026"; ctx.lineWidth = 1;
    for (var gx = 0; gx < W; gx += 32) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
    for (var gy = 0; gy < H; gy += 30) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
    var px = function(j){ return 14 + j / (pts.length - 1) * (W - 28); };
    var py = function(v){ var c = Math.max(t.min, Math.min(t.max, v));
      return H - 16 - (c - t.min) / (t.max - t.min) * (H - 32); };
    ctx.strokeStyle = "#ff5252"; ctx.setLineDash([7, 5]); ctx.beginPath();
    ctx.moveTo(0, py(t.limiar(relatorio.limiares)));
    ctx.lineTo(W, py(t.limiar(relatorio.limiares))); ctx.stroke(); ctx.setLineDash([]);
    // traçado contínuo com varredura: só até a frente da varredura, com brilho na ponta
    var frente = Math.min(1, fase);
    ctx.strokeStyle = t.cor; ctx.lineWidth = 3; ctx.shadowColor = t.cor; ctx.shadowBlur = 7;
    ctx.beginPath();
    pts.forEach(function(p, j) {
      if (j / (pts.length - 1) > frente) return;
      if (j === 0) ctx.moveTo(px(j), py(p[t.chave])); else ctx.lineTo(px(j), py(p[t.chave]));
    });
    ctx.stroke(); ctx.shadowBlur = 0;
    var jF = Math.min(pts.length - 1, Math.floor(frente * (pts.length - 1)));
    ctx.fillStyle = "#ffffff"; ctx.beginPath();
    ctx.arc(px(jF), py(pts[jF][t.chave]), 4.5, 0, 7); ctx.fill();
    document.getElementById("valor-" + i).textContent = t.fmt(pts[pts.length - 1][t.chave]);
    var rompeu = relatorio.alertas.some(function(a){
      return a.metrica === t.chave && a.dia === pts[pts.length - 1].dia; });
    document.getElementById("led-" + i).className = "led" + (rompeu ? " ruim" : "");
  });
  requestAnimationFrame(desenhar);
}

function mostrar(r) {
  relatorio = r;
  document.getElementById("modelo").textContent = r.modelo;
  document.getElementById("periodo").textContent =
    r.periodo.inicio + " a " + r.periodo.fim + " · " + r.periodo.dias + " dias";
  document.getElementById("saude").textContent = r.saude;
  document.getElementById("status").textContent = r.status.toUpperCase();
  document.getElementById("deriva").textContent = r.deriva.leitura + ".";
  document.getElementById("aviso").textContent = r.aviso +
    " Servidor só em 127.0.0.1 — nada sai desta máquina.";
  var alarme = document.getElementById("alarme");
  if (r.status === "critico") {
    alarme.className = "ligado";
    alarme.textContent = "⚠ ALARME: modelo em estado crítico — " + r.alertasRecentes +
      " alerta(s) na janela recente. Veja o relatório de saúde.";
  } else if (r.status === "atencao") {
    alarme.className = "ligado";
    alarme.textContent = "⚠ ATENÇÃO: sinais de deriva ou limiar rompido na janela recente.";
  } else { alarme.className = ""; alarme.textContent = ""; }
  document.getElementById("recomendacoes").innerHTML =
    r.recomendacoes.map(function(x){ return "<li>" + x + "</li>"; }).join("");
  document.getElementById("alertas").innerHTML = r.alertas.length
    ? r.alertas.slice(-8).reverse().map(function(a){
        return "<li>[" + a.severidade + "] " + a.dia + " — " + a.mensagem + "</li>"; }).join("")
    : "<li>Nenhum alerta no período.</li>";
}

function recalcular() {
  var limiares = {
    acuraciaMin: Number(document.getElementById("lim-acuracia").value) / 100,
    psiMax: Number(document.getElementById("lim-psi").value),
    latenciaMaxMs: Number(document.getElementById("lim-latencia").value),
    taxaErroMax: Number(document.getElementById("lim-erro").value) / 100
  };
  document.getElementById("v-acuracia").textContent = (limiares.acuraciaMin * 100).toFixed(1);
  document.getElementById("v-psi").textContent = limiares.psiMax.toFixed(2);
  document.getElementById("v-latencia").textContent = limiares.latenciaMaxMs;
  document.getElementById("v-erro").textContent = (limiares.taxaErroMax * 100).toFixed(1);
  if (!relatorio) return;
  fetch("/api/avaliar", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ modelo: relatorio.modelo, simulado: relatorio.simulado,
      pontos: relatorio.pontos, limiares: limiares }) })
    .then(function(res){ return res.json(); }).then(mostrar);
}

montarMonitores();
["lim-acuracia","lim-psi","lim-latencia","lim-erro"].forEach(function(id){
  document.getElementById(id).addEventListener("input", recalcular); });
fetch("/api/demo").then(function(res){ return res.json(); })
  .then(function(r){ mostrar(r); recalcular(); requestAnimationFrame(desenhar); });
</script>
</body>
</html>
`;
