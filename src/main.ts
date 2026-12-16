import { readFileSync, writeFileSync } from "node:fs";
import { avaliar, type EntradaAvaliacao } from "./avaliacao.ts";
import { imprimirRelatorio, relatorioDemo } from "./demo.ts";
import { graficoSvg } from "./grafico.ts";
import { servir, PORTA_PADRAO } from "./servidor.ts";

const VERSAO = "1.0.0";
const AJUDA = `ARA 941 — Avaliação Contínua de Modelos (sala de monitoramento)
Qualidade do modelo vigiada depois do lançamento: série temporal de
métricas, deriva (drift) contra a janela-base, alertas por limiar e
relatório de saúde. Local e privado — nada sai desta máquina.

Uso:
  ./bin/ara941 demo                          monitoramento da demo (série SIMULADA)
  ./bin/ara941 avaliar --arquivo serie.json  avalia a sua série (JSON)
  ./bin/ara941 grafico [arquivo]             traçados SVG da demo (padrão: stdout)
  ./bin/ara941 serve [--porta N]             sala web em 127.0.0.1:9410
  ./bin/ara941 --version                     versão
  ./bin/ara941 --help                        esta ajuda

Formato da série (veja exemplo/serie.json):
  {"modelo":"...","pontos":[{"dia":"2026-11-16","acuracia":0.91,
    "latenciaMs":186,"psi":0.06,"taxaErro":0.021}, ...],
   "limiares":{"acuraciaMin":0.85,"latenciaMaxMs":300,"psiMax":0.2,"taxaErroMax":0.05}}
`;

function main(args: string[]): number {
  const [comando, ...resto] = args;
  try {
    switch (comando) {
      case undefined:
      case "--help":
      case "-h":
      case "help":
      case "ajuda":
        console.log(AJUDA);
        return 0;
      case "--version":
      case "version":
        console.log(`ara941 ${VERSAO}`);
        return 0;
      case "demo":
        imprimirRelatorio(relatorioDemo());
        return 0;
      case "avaliar": {
        let arquivo: string | undefined;
        for (let i = 0; i < resto.length; i++) {
          if (resto[i] === "--arquivo" && resto[i + 1]) arquivo = resto[++i];
          else throw new Error(`argumento desconhecido: ${resto[i]}`);
        }
        if (!arquivo) throw new Error("uso: avaliar --arquivo serie.json");
        const entrada = JSON.parse(readFileSync(arquivo, "utf-8")) as EntradaAvaliacao;
        imprimirRelatorio(avaliar(entrada));
        return 0;
      }
      case "grafico": {
        const svg = graficoSvg();
        if (resto[0]) writeFileSync(resto[0], svg);
        else process.stdout.write(svg);
        return 0;
      }
      case "serve": {
        let porta = PORTA_PADRAO;
        for (let i = 0; i < resto.length; i++) {
          if (resto[i] === "--porta" && resto[i + 1]) {
            porta = Number(resto[++i]);
            if (!Number.isInteger(porta) || porta <= 0) throw new Error(`porta inválida: ${resto[i]}`);
          } else {
            throw new Error(`argumento desconhecido: ${resto[i]}`);
          }
        }
        servir(porta);
        return 0;
      }
      default:
        throw new Error(`comando desconhecido: ${comando} (tente --help)`);
    }
  } catch (e) {
    console.error(`erro: ${e instanceof Error ? e.message : String(e)}`);
    return 1;
  }
}

process.exitCode = main(process.argv.slice(2));
