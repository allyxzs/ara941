import { avaliar, serieSimulada, type RelatorioSaude } from "./avaliacao.ts";

// Demo determinística e offline: modelo fictício, série SIMULADA rotulada.
export const MODELO_DEMO = "classificador-churn v2.3 (fictício)";

export function relatorioDemo(): RelatorioSaude {
  return avaliar({ modelo: MODELO_DEMO, simulado: true, pontos: serieSimulada() });
}

export function imprimirRelatorio(r: RelatorioSaude): void {
  console.log("ARA 941 — Avaliação Contínua de Modelos (sala de monitoramento)");
  console.log(r.aviso);
  console.log();
  console.log(`modelo: ${r.modelo}`);
  console.log(`periodo: ${r.periodo.inicio} a ${r.periodo.fim} (${r.periodo.dias} dias)`);
  console.log(`status: ${r.status}`);
  console.log(`saude: ${r.saude}/100`);
  console.log(
    `acuracia_media_base_pct: ${(r.base.acuracia.media * 100).toFixed(2)}` +
      ` · acuracia_media_recente_pct: ${(r.recente.acuracia.media * 100).toFixed(2)}`,
  );
  console.log(
    `psi_medio_recente: ${r.recente.psi.media.toFixed(3)}` +
      ` · latencia_media_recente_ms: ${r.recente.latenciaMs.media.toFixed(1)}` +
      ` · taxa_erro_recente_pct: ${(r.recente.taxaErro.media * 100).toFixed(2)}`,
  );
  console.log(`deriva: ${r.deriva.leitura}`);
  console.log(
    `inclinacao_acuracia_pp_dia: ${(r.deriva.inclinacaoAcuraciaDia * 100).toFixed(3)}`,
  );
  console.log(`alertas: ${r.alertas.length} no periodo · ${r.alertasRecentes} na janela recente`);
  for (const a of r.alertas.slice(-8)) {
    console.log(`  [${a.severidade}] ${a.dia} ${a.mensagem}`);
  }
  console.log();
  console.log("Relatório de saúde — recomendações:");
  for (const rec of r.recomendacoes) console.log(`  - ${rec}`);
}
