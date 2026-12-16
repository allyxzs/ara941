import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import { criarServidor } from "../src/servidor.ts";
import { serieSimulada } from "../src/avaliacao.ts";

let servidor: Server;
let base = "";

before(async () => {
  servidor = criarServidor();
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const endereco = servidor.address();
  if (typeof endereco === "object" && endereco) base = `http://127.0.0.1:${endereco.port}`;
});

after(() => servidor.close());

test("GET /api/health identifica o agente e a porta", async () => {
  const r = await fetch(`${base}/api/health`);
  assert.equal(r.status, 200);
  const corpo = (await r.json()) as Record<string, unknown>;
  assert.equal(corpo.ok, true);
  assert.equal(corpo.agente, "ara941");
  assert.equal(corpo.porta, 9410);
});

test("GET /api/demo devolve relatório da série simulada", async () => {
  const r = await fetch(`${base}/api/demo`);
  assert.equal(r.status, 200);
  const corpo = (await r.json()) as { simulado: boolean; status: string; alertas: unknown[] };
  assert.equal(corpo.simulado, true);
  assert.equal(corpo.status, "critico");
  assert.ok(corpo.alertas.length > 0);
});

test("POST /api/avaliar avalia série enviada", async () => {
  const r = await fetch(`${base}/api/avaliar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ modelo: "teste", pontos: serieSimulada() }),
  });
  assert.equal(r.status, 200);
  const corpo = (await r.json()) as { modelo: string; deriva: { detectada: boolean } };
  assert.equal(corpo.modelo, "teste");
  assert.equal(corpo.deriva.detectada, true);
});

test("POST inválido devolve 400 e rota desconhecida 404", async () => {
  const ruim = await fetch(`${base}/api/avaliar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pontos: [] }),
  });
  assert.equal(ruim.status, 400);
  const naoExiste = await fetch(`${base}/nada`);
  assert.equal(naoExiste.status, 404);
  const metodo = await fetch(`${base}/api/demo`, { method: "DELETE" });
  assert.equal(metodo.status, 405);
});

test("página é a sala de monitoramento com monitores", async () => {
  const r = await fetch(`${base}/`);
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /SALA DE MONITORAMENTO/);
  assert.match(html, /MODELO SOB OBSERVAÇÃO/);
  assert.match(html, /LIMIARES DE ALARME/);
});
