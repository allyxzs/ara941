# ARA 941 — Avaliação Contínua de Modelos

![Demonstração do ARA 941](assets/demo.gif)

<img src="assets/logo.svg" alt="Logo do ARA 941" width="120">

> **O modelo lançou. E agora, quem vigia os sinais vitais dele?**

Ferramenta **local e privada** da família ARA 9xx (Inteligência & Pesquisa)
que acompanha a qualidade de um modelo **depois do lançamento**: recebe a
série temporal diária das métricas, compara a janela recente com a
janela-base para detectar **deriva (drift)**, dispara **alertas** quando um
limiar é rompido e fecha um **relatório de saúde** com nota, status e
recomendações. Tudo calculado nesta máquina, sem rede, sem telemetria, sem
dependências — só a biblioteca padrão do Node (TypeScript com type
stripping nativo, Node 22+).

A interface é uma **sala de monitoramento**: uma parede de monitores de
sinais vitais do modelo (acurácia, PSI, latência e taxa de erro), cada um
com traçado contínuo varrendo a tela, linha de limiar tracejada, LED de
estado e faixa de alarme quando o modelo entra em estado crítico. Os
limiares têm controles deslizantes que recalculam o relatório na hora.

## O que ele calcula

- **Janela-base × janela recente** (7 dias por padrão): média, desvio,
  mínimo e máximo de cada métrica nos dois trechos.
- **Deriva**: variação da acurácia média em pontos percentuais, deslocamento
  em desvios-padrão da base (z), variação do PSI, da latência e da taxa de
  erro, e a inclinação da acurácia por regressão linear (pp/dia). Deriva é
  declarada quando |z| ≥ 2, a acurácia cai ≥ 3 pp ou o PSI recente passa do
  teto.
- **Alertas por limiar**: cada dia que rompe um limiar vira um alerta com
  severidade (`atencao` ou `critico` conforme a distância do limiar).
- **Saúde 0–100 e status** (`saudavel` / `atencao` / `critico`): descontos
  determinísticos e auditáveis a partir dos alertas recentes, da deriva e
  dos tetos rompidos — a fórmula está em `src/avaliacao.ts`.
- **Recomendações** determinísticas conforme o quadro (investigar
  distribuição de entrada, retreino/rollback, latência, confirmar com
  rótulos reais).

Limiares padrão: acurácia mínima 85%, latência máxima 300 ms, PSI máximo
0,20 e taxa de erro máxima 5% — todos ajustáveis por arquivo, API ou pelos
controles da sala de monitoramento.

## Demonstração (série simulada)

A demo usa um modelo fictício (`classificador-churn v2.3`) com uma **série
simulada e rotulada como tal** em toda saída: 30 dias estáveis até o dia 18
e derivando depois (acurácia cai, PSI/latência/erro sobem), gerada por PRNG
determinístico com data inicial fixa (2026-11-16). Mesma entrada, mesma
saída, byte a byte.

```console
$ ./bin/ara941 demo
ARA 941 — Avaliação Contínua de Modelos (sala de monitoramento)
SÉRIE SIMULADA (dados fictícios gerados localmente para demonstração) — não é medição de um modelo real.

modelo: classificador-churn v2.3 (fictício)
periodo: 2026-11-16 a 2026-12-15 (30 dias)
status: critico
saude: 18/100
acuracia_media_base_pct: 91.40 · acuracia_media_recente_pct: 84.03
psi_medio_recente: 0.256 · latencia_media_recente_ms: 300.9 · taxa_erro_recente_pct: 5.62
deriva: deriva detectada: acurácia média -7.37 pp vs. base (z=-16.39), PSI médio recente 0.256
inclinacao_acuracia_pp_dia: -0.313
alertas: 18 no periodo · 18 na janela recente
  [atencao] 2026-12-14 acurácia 83.3% abaixo do mínimo 85.0%
  [atencao] 2026-12-14 latência 335 ms acima do teto 300 ms
  [critico] 2026-12-14 PSI 0.306 acima do teto 0.2 (distribuição derivando)
  [atencao] 2026-12-14 taxa de erro 6.6% acima do teto 5.0%
  [atencao] 2026-12-15 acurácia 81.6% abaixo do mínimo 85.0%
  [atencao] 2026-12-15 latência 331 ms acima do teto 300 ms
  [critico] 2026-12-15 PSI 0.301 acima do teto 0.2 (distribuição derivando)
  [atencao] 2026-12-15 taxa de erro 7.1% acima do teto 5.0%

Relatório de saúde — recomendações:
  - Investigar mudança na distribuição de entrada (PSI/z) antes de retreinar: compare fatias recentes com a janela-base.
  - Acurácia recente abaixo do limiar: avaliar retreino ou rollback para a versão anterior.
  - Latência recente acima do teto: revisar tamanho do modelo, lote e infraestrutura de inferência.
  - Confirmar com rótulos reais recentes — métricas de produção podem atrasar ou vir enviesadas.
```

![Sala de monitoramento](assets/print.png)

![Traçados do monitor](assets/grafico.svg)

O `assets/grafico.svg` é gerado pelo próprio código (`./bin/ara941
grafico`) e conferido por diff no `make check` e no CI. O `print.png` e o
`demo.gif` são desenhados por `tools/make_assets.py` (PIL) a partir da
saída real da demo e da série de exemplo.

## Como rodar

Requer Node 22+ (type stripping nativo). Sem instalar nada:

```console
./bin/ara941 demo                                   # monitoramento da demo (simulada)
./bin/ara941 avaliar --arquivo exemplo/serie.json   # avalia a sua série
./bin/ara941 grafico assets/grafico.svg             # traçados SVG da demo
./bin/ara941 serve                                  # sala web em 127.0.0.1:9410
./bin/ara941 --version
make check                                          # testes + diff do gráfico + demo + exemplo
```

### Formato da série

Veja `exemplo/serie.json` (a mesma série simulada da demo, rotulada):

```json
{
  "modelo": "meu-modelo v1",
  "limiares": { "acuraciaMin": 0.85, "latenciaMaxMs": 300, "psiMax": 0.2, "taxaErroMax": 0.05 },
  "pontos": [
    { "dia": "2026-11-16", "acuracia": 0.91, "latenciaMs": 186, "psi": 0.06, "taxaErro": 0.021 }
  ]
}
```

Mínimo de 8 dias; `acuracia` e `taxaErro` entre 0 e 1. Os pontos podem vir
fora de ordem — são ordenados pelo dia.

## API (só em 127.0.0.1:9410)

| Rota | Método | O que devolve |
| --- | --- | --- |
| `/` | GET | sala de monitoramento (HTML) |
| `/api/health` | GET | `{"ok":true,"agente":"ara941","nome":"Avaliação Contínua de Modelos","porta":9410}` |
| `/api/demo` | GET | relatório completo da demo (série simulada) |
| `/api/avaliar` | POST | relatório da série enviada no corpo (mesmo formato do arquivo) |

## Testes

```console
node --test tests/*.test.ts   # ou: make test
```

13 testes cobrindo o núcleo (estatística, inclinação, determinismo da
simulação, detecção de deriva, série estável saudável, limiares
personalizados, validação, ordenação), o gráfico determinístico e o
servidor (health, demo, POST, erros 400/404/405 e a página).

## Privacidade e limites

- Servidor preso a `127.0.0.1:9410`; nenhuma chamada de rede externa, sem
  CDN, sem telemetria. Suas métricas não saem da máquina.
- A série da demo é **simulada e rotulada** — não é medição de modelo real.
- O relatório é um instrumento de triagem: PSI, z e limiares apontam onde
  olhar, mas a decisão de retreinar, reverter ou manter é de quem opera o
  modelo, idealmente confirmada com rótulos reais recentes.

## Licença

MIT — Copyright (c) 2026 allyxzs. Veja `LICENSE`.
