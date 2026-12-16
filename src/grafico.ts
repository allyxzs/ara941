import { relatorioDemo } from "./demo.ts";

// Gráfico SVG determinístico gerado pelo próprio código: a tela do monitor
// de sinais vitais com os traçados contínuos da série simulada da demo.
export function graficoSvg(): string {
  const r = relatorioDemo();
  const L = 820;
  const A = 460;
  const x0 = 70;
  const x1 = 780;
  const trilhas = [
    {
      rotulo: "ACURÁCIA", cor: "#39ff88", unidade: "%",
      valores: r.pontos.map((p) => p.acuracia * 100),
      min: 76, max: 96, limiar: r.limiares.acuraciaMin * 100, y: 84, h: 92,
      fmt: (v: number) => v.toFixed(1),
    },
    {
      rotulo: "PSI (deriva)", cor: "#ffd23f", unidade: "",
      valores: r.pontos.map((p) => p.psi),
      min: 0, max: 0.4, limiar: r.limiares.psiMax, y: 212, h: 92,
      fmt: (v: number) => v.toFixed(3),
    },
    {
      rotulo: "LATÊNCIA", cor: "#37c8ff", unidade: " ms",
      valores: r.pontos.map((p) => p.latenciaMs),
      min: 120, max: 400, limiar: r.limiares.latenciaMaxMs, y: 340, h: 92,
      fmt: (v: number) => v.toFixed(0),
    },
  ];
  const linhas: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}">`,
    `<rect width="100%" height="100%" fill="#0b1512"/>`,
    `<rect x="10" y="10" width="${L - 20}" height="${A - 20}" fill="none" stroke="#1e3a30" stroke-width="3"/>`,
    `<text x="28" y="40" font-family="monospace" font-size="19" fill="#c9ffe0">ARA 941 · MONITOR DE MODELO — ${r.modelo}</text>`,
    `<text x="28" y="60" font-family="monospace" font-size="12" fill="#7fb89b">série SIMULADA ${r.periodo.inicio} a ${r.periodo.fim} · status ${r.status.toUpperCase()} · saúde ${r.saude}/100 · alertas ${r.alertas.length}</text>`,
  ];
  for (const t of trilhas) {
    const px = (i: number) => x0 + (i / (t.valores.length - 1)) * (x1 - x0);
    const py = (v: number) =>
      t.y + t.h - ((Math.max(t.min, Math.min(t.max, v)) - t.min) / (t.max - t.min)) * t.h;
    for (let gx = x0; gx <= x1; gx += 35.5) {
      linhas.push(`<line x1="${gx.toFixed(1)}" y1="${t.y}" x2="${gx.toFixed(1)}" y2="${t.y + t.h}" stroke="#143026" stroke-width="1"/>`);
    }
    linhas.push(
      `<rect x="${x0}" y="${t.y}" width="${x1 - x0}" height="${t.h}" fill="none" stroke="#1e3a30"/>`,
      `<line x1="${x0}" y1="${py(t.limiar).toFixed(1)}" x2="${x1}" y2="${py(t.limiar).toFixed(1)}" stroke="#ff5252" stroke-width="1.5" stroke-dasharray="6 4"/>`,
      `<text x="28" y="${t.y + 16}" font-family="monospace" font-size="11" fill="${t.cor}">${t.rotulo.split(" ")[0]}</text>`,
      `<text x="${x1 - 118}" y="${t.y + 16}" font-family="monospace" font-size="12" fill="${t.cor}">${t.rotulo} ${t.fmt(t.valores[t.valores.length - 1])}${t.unidade}</text>`,
      `<polyline fill="none" stroke="${t.cor}" stroke-width="2.5" points="${t.valores.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(" ")}"/>`,
    );
    // Marcadores nos dias com alerta desta métrica (aprox. pela trilha).
    const metrica = t.rotulo.startsWith("ACUR") ? "acuracia" : t.rotulo.startsWith("PSI") ? "psi" : "latenciaMs";
    for (const a of r.alertas.filter((al) => al.metrica === metrica)) {
      const i = r.pontos.findIndex((p) => p.dia === a.dia);
      if (i >= 0) {
        linhas.push(`<circle cx="${px(i).toFixed(1)}" cy="${py(t.valores[i]).toFixed(1)}" r="4" fill="#ff5252"/>`);
      }
    }
  }
  linhas.push(
    `<text x="28" y="${A - 14}" font-family="monospace" font-size="11" fill="#7fb89b">linha tracejada = limiar · pontos vermelhos = alertas · dados simulados, cálculo local</text>`,
    `</svg>`,
  );
  return linhas.join("\n") + "\n";
}
