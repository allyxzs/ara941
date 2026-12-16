// ARA 941 — Avaliação Contínua de Modelos.
// Núcleo local e determinístico: série temporal de métricas de um modelo
// já lançado, deriva (drift) entre janela-base e janela recente, alertas
// por limiar e relatório de saúde. Sem rede, sem telemetria: a série vem
// de quem chama (arquivo, API ou a simulação rotulada da demo).

export interface Ponto {
  dia: string; // AAAA-MM-DD
  acuracia: number; // 0..1
  latenciaMs: number; // >= 0
  psi: number; // Population Stability Index, >= 0
  taxaErro: number; // 0..1
}

export interface Limiares {
  acuraciaMin: number;
  latenciaMaxMs: number;
  psiMax: number;
  taxaErroMax: number;
}

export const LIMIARES_PADRAO: Limiares = {
  acuraciaMin: 0.85,
  latenciaMaxMs: 300,
  psiMax: 0.2,
  taxaErroMax: 0.05,
};

export interface EntradaAvaliacao {
  modelo?: string;
  simulado?: boolean;
  pontos: Ponto[];
  limiares?: Partial<Limiares>;
  janelaBase?: number;
}

export interface Alerta {
  dia: string;
  metrica: "acuracia" | "latenciaMs" | "psi" | "taxaErro";
  valor: number;
  limiar: number;
  severidade: "atencao" | "critico";
  mensagem: string;
}

export interface Estatistica {
  media: number;
  desvio: number;
  minimo: number;
  maximo: number;
}

export interface RelatorioSaude {
  agente: "ara941";
  modelo: string;
  simulado: boolean;
  aviso: string;
  periodo: { inicio: string; fim: string; dias: number };
  limiares: Limiares;
  janelaBase: number;
  base: Record<keyof Omit<Ponto, "dia">, Estatistica>;
  recente: Record<keyof Omit<Ponto, "dia">, Estatistica>;
  deriva: {
    acuraciaPp: number; // variação da média, em pontos percentuais
    latenciaMs: number;
    psi: number;
    taxaErroPp: number;
    zAcuracia: number; // deslocamento da média em desvios da base
    inclinacaoAcuraciaDia: number; // regressão linear, por dia
    detectada: boolean;
    leitura: string;
  };
  alertas: Alerta[];
  alertasRecentes: number;
  saude: number; // 0..100
  status: "saudavel" | "atencao" | "critico";
  recomendacoes: string[];
  pontos: Ponto[];
}

const METRICAS = ["acuracia", "latenciaMs", "psi", "taxaErro"] as const;
type Metrica = (typeof METRICAS)[number];

function arredondar(v: number, casas: number): number {
  const f = 10 ** casas;
  return Math.round(v * f) / f;
}

export function estatistica(valores: number[]): Estatistica {
  if (valores.length === 0) throw new Error("estatística de lista vazia");
  const media = valores.reduce((s, v) => s + v, 0) / valores.length;
  const variancia =
    valores.reduce((s, v) => s + (v - media) ** 2, 0) / valores.length;
  return {
    media: arredondar(media, 6),
    desvio: arredondar(Math.sqrt(variancia), 6),
    minimo: Math.min(...valores),
    maximo: Math.max(...valores),
  };
}

/** Inclinação da regressão linear simples (unidade por índice/dia). */
export function inclinacao(valores: number[]): number {
  const n = valores.length;
  if (n < 2) return 0;
  const mx = (n - 1) / 2;
  const my = valores.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let den = 0;
  valores.forEach((v, i) => {
    num += (i - mx) * (v - my);
    den += (i - mx) ** 2;
  });
  return den === 0 ? 0 : arredondar(num / den, 8);
}

function validar(entrada: EntradaAvaliacao): Ponto[] {
  if (!entrada || !Array.isArray(entrada.pontos)) {
    throw new Error("campo 'pontos' obrigatório (lista de métricas por dia)");
  }
  const pontos = entrada.pontos;
  if (pontos.length < 8) {
    throw new Error(`série curta demais: ${pontos.length} dia(s), mínimo 8`);
  }
  for (const p of pontos) {
    if (typeof p?.dia !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(p.dia)) {
      throw new Error(`dia inválido: ${JSON.stringify(p?.dia)} (esperado AAAA-MM-DD)`);
    }
    for (const m of METRICAS) {
      if (typeof p[m] !== "number" || !Number.isFinite(p[m])) {
        throw new Error(`métrica '${m}' inválida em ${p.dia}`);
      }
    }
    if (p.acuracia < 0 || p.acuracia > 1) throw new Error(`acuracia fora de 0..1 em ${p.dia}`);
    if (p.taxaErro < 0 || p.taxaErro > 1) throw new Error(`taxaErro fora de 0..1 em ${p.dia}`);
    if (p.latenciaMs < 0) throw new Error(`latenciaMs negativa em ${p.dia}`);
    if (p.psi < 0) throw new Error(`psi negativo em ${p.dia}`);
  }
  return [...pontos].sort((a, b) => a.dia.localeCompare(b.dia));
}

function alertasDe(pontos: Ponto[], lim: Limiares): Alerta[] {
  const alertas: Alerta[] = [];
  for (const p of pontos) {
    if (p.acuracia < lim.acuraciaMin) {
      alertas.push({
        dia: p.dia, metrica: "acuracia", valor: p.acuracia, limiar: lim.acuraciaMin,
        severidade: p.acuracia < lim.acuraciaMin - 0.05 ? "critico" : "atencao",
        mensagem: `acurácia ${(p.acuracia * 100).toFixed(1)}% abaixo do mínimo ${(lim.acuraciaMin * 100).toFixed(1)}%`,
      });
    }
    if (p.latenciaMs > lim.latenciaMaxMs) {
      alertas.push({
        dia: p.dia, metrica: "latenciaMs", valor: p.latenciaMs, limiar: lim.latenciaMaxMs,
        severidade: p.latenciaMs > lim.latenciaMaxMs * 1.5 ? "critico" : "atencao",
        mensagem: `latência ${p.latenciaMs.toFixed(0)} ms acima do teto ${lim.latenciaMaxMs} ms`,
      });
    }
    if (p.psi > lim.psiMax) {
      alertas.push({
        dia: p.dia, metrica: "psi", valor: p.psi, limiar: lim.psiMax,
        severidade: p.psi > lim.psiMax + 0.1 ? "critico" : "atencao",
        mensagem: `PSI ${p.psi.toFixed(3)} acima do teto ${lim.psiMax} (distribuição derivando)`,
      });
    }
    if (p.taxaErro > lim.taxaErroMax) {
      alertas.push({
        dia: p.dia, metrica: "taxaErro", valor: p.taxaErro, limiar: lim.taxaErroMax,
        severidade: p.taxaErro > lim.taxaErroMax * 2 ? "critico" : "atencao",
        mensagem: `taxa de erro ${(p.taxaErro * 100).toFixed(1)}% acima do teto ${(lim.taxaErroMax * 100).toFixed(1)}%`,
      });
    }
  }
  return alertas;
}

export function avaliar(entrada: EntradaAvaliacao): RelatorioSaude {
  const pontos = validar(entrada);
  const limiares: Limiares = { ...LIMIARES_PADRAO, ...(entrada.limiares ?? {}) };
  for (const [k, v] of Object.entries(limiares)) {
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) {
      throw new Error(`limiar '${k}' inválido`);
    }
  }
  const janelaBase = Math.max(
    3,
    Math.min(entrada.janelaBase ?? 7, Math.floor(pontos.length / 2)),
  );
  const trechoBase = pontos.slice(0, janelaBase);
  const trechoRecente = pontos.slice(-janelaBase);
  const base = {} as Record<Metrica, Estatistica>;
  const recente = {} as Record<Metrica, Estatistica>;
  for (const m of METRICAS) {
    base[m] = estatistica(trechoBase.map((p) => p[m]));
    recente[m] = estatistica(trechoRecente.map((p) => p[m]));
  }

  const desvioBase = Math.max(base.acuracia.desvio, 0.001);
  const zAcuracia = arredondar(
    (recente.acuracia.media - base.acuracia.media) / desvioBase, 3,
  );
  const deriva = {
    acuraciaPp: arredondar((recente.acuracia.media - base.acuracia.media) * 100, 2),
    latenciaMs: arredondar(recente.latenciaMs.media - base.latenciaMs.media, 1),
    psi: arredondar(recente.psi.media - base.psi.media, 4),
    taxaErroPp: arredondar((recente.taxaErro.media - base.taxaErro.media) * 100, 2),
    zAcuracia,
    inclinacaoAcuraciaDia: inclinacao(pontos.map((p) => p.acuracia)),
    detectada: false,
    leitura: "",
  };
  deriva.detectada =
    Math.abs(zAcuracia) >= 2 || deriva.acuraciaPp <= -3 || recente.psi.media > limiares.psiMax;
  deriva.leitura = deriva.detectada
    ? `deriva detectada: acurácia média ${deriva.acuraciaPp >= 0 ? "+" : ""}${deriva.acuraciaPp.toFixed(2)} pp vs. base (z=${zAcuracia.toFixed(2)}), PSI médio recente ${recente.psi.media.toFixed(3)}`
    : `sem deriva relevante: acurácia média ${deriva.acuraciaPp >= 0 ? "+" : ""}${deriva.acuraciaPp.toFixed(2)} pp vs. base (z=${zAcuracia.toFixed(2)})`;

  const alertas = alertasDe(pontos, limiares);
  const diasRecentes = new Set(trechoRecente.map((p) => p.dia));
  const recentes = alertas.filter((a) => diasRecentes.has(a.dia));
  const criticosRecentes = recentes.filter((a) => a.severidade === "critico").length;

  // Saúde 0..100: descontos determinísticos e auditáveis.
  let saude = 100;
  saude -= Math.min(30, recentes.length * 4);
  saude -= Math.min(24, criticosRecentes * 8);
  saude -= Math.min(20, Math.max(0, -deriva.acuraciaPp) * 3);
  saude -= recente.psi.media > limiares.psiMax ? 10 : 0;
  saude -= recente.latenciaMs.media > limiares.latenciaMaxMs ? 6 : 0;
  saude = Math.max(0, Math.min(100, Math.round(saude)));

  const status: RelatorioSaude["status"] =
    criticosRecentes > 0 || saude < 60
      ? "critico"
      : recentes.length > 0 || saude < 85 || deriva.detectada
        ? "atencao"
        : "saudavel";

  const recomendacoes: string[] = [];
  if (deriva.detectada) {
    recomendacoes.push("Investigar mudança na distribuição de entrada (PSI/z) antes de retreinar: compare fatias recentes com a janela-base.");
  }
  if (recente.acuracia.media < limiares.acuraciaMin) {
    recomendacoes.push("Acurácia recente abaixo do limiar: avaliar retreino ou rollback para a versão anterior.");
  }
  if (recente.latenciaMs.media > limiares.latenciaMaxMs) {
    recomendacoes.push("Latência recente acima do teto: revisar tamanho do modelo, lote e infraestrutura de inferência.");
  }
  if (recentes.length === 0 && !deriva.detectada) {
    recomendacoes.push("Manter o monitoramento: nenhum limiar rompido na janela recente.");
  }
  recomendacoes.push("Confirmar com rótulos reais recentes — métricas de produção podem atrasar ou vir enviesadas.");

  return {
    agente: "ara941",
    modelo: entrada.modelo?.trim() || "modelo sem nome",
    simulado: entrada.simulado === true,
    aviso: entrada.simulado
      ? "SÉRIE SIMULADA (dados fictícios gerados localmente para demonstração) — não é medição de um modelo real."
      : "Série fornecida por quem chamou; o cálculo é local e nada sai desta máquina.",
    periodo: { inicio: pontos[0].dia, fim: pontos[pontos.length - 1].dia, dias: pontos.length },
    limiares,
    janelaBase,
    base,
    recente,
    deriva,
    alertas,
    alertasRecentes: recentes.length,
    saude,
    status,
    recomendacoes,
    pontos,
  };
}

// --- Simulação rotulada -------------------------------------------------
// PRNG determinístico (mulberry32): mesma semente, mesma série, byte a byte.
function mulberry32(semente: number): () => number {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Série SIMULADA de 30 dias: estável até o dia 18 e derivando depois
 * (acurácia cai, PSI/latência/erro sobem). Data inicial fixa.
 */
export function serieSimulada(semente = 941, dias = 30): Ponto[] {
  if (!Number.isInteger(dias) || dias < 8) throw new Error("dias deve ser inteiro >= 8");
  const rnd = mulberry32(semente);
  const ruido = (amp: number) => (rnd() * 2 - 1) * amp;
  const inicio = Date.UTC(2026, 10, 16); // 2026-11-16, referência fixa
  const pontos: Ponto[] = [];
  for (let i = 0; i < dias; i++) {
    const t = i < 18 ? 0 : Math.min(1, (i - 17) / 12); // rampa da deriva
    const dia = new Date(inicio + i * 86_400_000).toISOString().slice(0, 10);
    pontos.push({
      dia,
      acuracia: arredondar(0.912 - 0.095 * t + ruido(0.008), 4),
      latenciaMs: arredondar(186 + 158 * t + ruido(14), 1),
      psi: arredondar(Math.max(0.01, 0.062 + 0.25 * t + ruido(0.018)), 4),
      taxaErro: arredondar(Math.max(0.001, 0.021 + 0.047 * t + ruido(0.004)), 4),
    });
  }
  return pontos;
}
