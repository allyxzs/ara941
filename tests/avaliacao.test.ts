import { test } from "node:test";
import assert from "node:assert/strict";
import {
  avaliar, estatistica, inclinacao, serieSimulada, type Ponto,
} from "../src/avaliacao.ts";
import { relatorioDemo } from "../src/demo.ts";
import { graficoSvg } from "../src/grafico.ts";

function serieEstavel(dias = 20): Ponto[] {
  return Array.from({ length: dias }, (_, i) => ({
    dia: `2026-11-${String(i + 1).padStart(2, "0")}`,
    acuracia: 0.91,
    latenciaMs: 180,
    psi: 0.05,
    taxaErro: 0.02,
  }));
}

test("estatística e inclinação conferem com cálculo manual", () => {
  const e = estatistica([1, 2, 3, 4]);
  assert.equal(e.media, 2.5);
  assert.ok(Math.abs(e.desvio - Math.sqrt(1.25)) < 1e-6);
  assert.equal(inclinacao([1, 2, 3, 4]), 1);
  assert.equal(inclinacao([4, 4, 4]), 0);
});

test("simulação é determinística, rotulada e deriva no fim", () => {
  const a = serieSimulada();
  const b = serieSimulada();
  assert.deepEqual(a, b);
  assert.equal(a.length, 30);
  assert.equal(a[0].dia, "2026-11-16");
  assert.ok(a[29].acuracia < a[0].acuracia - 0.05);
  assert.ok(a[29].psi > 0.25);
  assert.notDeepEqual(serieSimulada(7), a);
});

test("demo detecta deriva, alertas e status crítico", () => {
  const r = relatorioDemo();
  assert.equal(r.simulado, true);
  assert.match(r.aviso, /SIMULADA/);
  assert.equal(r.deriva.detectada, true);
  assert.ok(r.deriva.acuraciaPp < -3);
  assert.ok(r.alertas.length > 0);
  assert.ok(r.alertasRecentes > 0);
  assert.equal(r.status, "critico");
  assert.ok(r.saude < 60);
  assert.ok(r.recomendacoes.length >= 2);
});

test("série estável fica saudável, sem alertas nem deriva", () => {
  const r = avaliar({ modelo: "estável", pontos: serieEstavel() });
  assert.equal(r.status, "saudavel");
  assert.equal(r.saude, 100);
  assert.equal(r.alertas.length, 0);
  assert.equal(r.deriva.detectada, false);
});

test("limiares personalizados mudam os alertas", () => {
  const frouxo = avaliar({
    pontos: serieSimulada(),
    limiares: { acuraciaMin: 0.7, psiMax: 0.9, latenciaMaxMs: 900, taxaErroMax: 0.5 },
  });
  assert.equal(frouxo.alertas.length, 0);
  const apertado = avaliar({ pontos: serieEstavel(), limiares: { acuraciaMin: 0.95 } });
  assert.equal(apertado.alertas.length, 20);
  assert.ok(apertado.alertas.every((a) => a.metrica === "acuracia"));
});

test("validação rejeita série curta e valores fora da faixa", () => {
  assert.throws(() => avaliar({ pontos: serieEstavel(5) }), /mínimo 8/);
  const ruim = serieEstavel();
  ruim[3] = { ...ruim[3], acuracia: 1.4 };
  assert.throws(() => avaliar({ pontos: ruim }), /acuracia fora de 0\.\.1/);
  const semDia = serieEstavel();
  semDia[0] = { ...semDia[0], dia: "16/11/2026" };
  assert.throws(() => avaliar({ pontos: semDia }), /dia inválido/);
});

test("pontos fora de ordem são ordenados pelo dia", () => {
  const invertida = [...serieSimulada()].reverse();
  const r = avaliar({ pontos: invertida });
  assert.equal(r.periodo.inicio, "2026-11-16");
  assert.equal(r.pontos[0].dia, "2026-11-16");
});

test("grafico.svg é determinístico e traz traçados e limiares", () => {
  const svg = graficoSvg();
  assert.equal(svg, graficoSvg());
  assert.match(svg, /MONITOR DE MODELO/);
  assert.match(svg, /SIMULADA/);
  assert.equal((svg.match(/<polyline/g) ?? []).length, 3);
  assert.match(svg, /stroke-dasharray/);
});
