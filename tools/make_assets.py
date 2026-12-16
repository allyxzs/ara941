#!/usr/bin/env python3
"""Gera assets/print.png e assets/demo.gif (820x460) a partir da saída
REAL de `./bin/ara941 demo` e da série de exemplo/serie.json.
Cena: sala de monitoramento — parede de monitores de sinais vitais do
modelo, traçados contínuos varrendo a tela e faixa de alarme."""
import json
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
L, A = 820, 460
FD = "/usr/share/fonts/truetype/dejavu/"


def fonte(nome, tam):
    return ImageFont.truetype(FD + nome, tam)


MONO = lambda t: fonte("DejaVuSansMono.ttf", t)  # noqa: E731
MONO_B = lambda t: fonte("DejaVuSansMono-Bold.ttf", t)  # noqa: E731


def ler_demo():
    saida = subprocess.run([str(RAIZ / "bin" / "ara941"), "demo"],
                           capture_output=True, text=True, check=True, cwd=RAIZ).stdout
    serie = json.loads((RAIZ / "exemplo" / "serie.json").read_text(encoding="utf-8"))
    dados = {
        "modelo": re.search(r"modelo: (.+)", saida).group(1),
        "status": re.search(r"status: (\w+)", saida).group(1),
        "saude": int(re.search(r"saude: (\d+)/100", saida).group(1)),
        "alertas": int(re.search(r"alertas: (\d+)", saida).group(1)),
        "pontos": serie["pontos"],
        "limiares": serie["limiares"],
    }
    if len(dados["pontos"]) != 30:
        sys.exit(f"série inesperada: {len(dados['pontos'])} pontos")
    return dados


TRILHAS = [
    ("acuracia", "ACURÁCIA", (57, 255, 136), 0.76, 0.96,
     lambda v: f"{v * 100:.1f}%", lambda lim: lim["acuraciaMin"]),
    ("psi", "PSI · DERIVA", (255, 210, 63), 0.0, 0.4,
     lambda v: f"{v:.3f}", lambda lim: lim["psiMax"]),
    ("latenciaMs", "LATÊNCIA", (55, 200, 255), 120, 400,
     lambda v: f"{v:.0f} ms", lambda lim: lim["latenciaMaxMs"]),
    ("taxaErro", "TAXA DE ERRO", (255, 159, 67), 0.0, 0.1,
     lambda v: f"{v * 100:.1f}%", lambda lim: lim["taxaErroMax"]),
]


def monitor(d, dados, trilha, caixa, revelado):
    chave, rotulo, cor, vmin, vmax, fmt, limiar = trilha
    x, y, w, h = caixa
    d.rounded_rectangle([x, y, x + w, y + h], 14, fill=(43, 51, 56),
                        outline=(90, 102, 109), width=2)
    for cx in (x + 12, x + w - 12):  # parafusos
        d.ellipse([cx - 4, y + 4, cx + 4, y + 12], fill=(160, 170, 176))
    tx, ty, tw, th = x + 14, y + 16, w - 28, h - 58
    d.rounded_rectangle([tx, ty, tx + tw, ty + th], 8, fill=(11, 21, 18))
    for gx in range(tx + 24, tx + tw, 24):
        d.line([(gx, ty + 2), (gx, ty + th - 2)], fill=(20, 48, 38))
    for gy in range(ty + 20, ty + th, 20):
        d.line([(tx + 2, gy), (tx + tw - 2, gy)], fill=(20, 48, 38))

    def px(i, n):
        return tx + 8 + i / (n - 1) * (tw - 16)

    def py(v):
        v = max(vmin, min(vmax, v))
        return ty + th - 8 - (v - vmin) / (vmax - vmin) * (th - 16)

    lim_y = py(limiar(dados["limiares"]))
    for sx in range(tx + 4, tx + tw - 8, 14):  # limiar tracejado
        d.line([(sx, lim_y), (sx + 7, lim_y)], fill=(255, 82, 82), width=2)
    valores = [p[chave] for p in dados["pontos"]]
    n = max(2, int(len(valores) * revelado))
    pontos = [(px(i, len(valores)), py(v)) for i, v in enumerate(valores[:n])]
    d.line(pontos, fill=cor, width=3, joint="curve")
    hx, hy = pontos[-1]  # ponta brilhante da varredura
    d.ellipse([hx - 5, hy - 5, hx + 5, hy + 5], fill=(255, 255, 255))
    d.ellipse([x + 16, y + h - 32, x + 28, y + h - 20],
              fill=(255, 82, 82) if dados["status"] == "critico" else (57, 255, 136))
    d.text((x + 36, y + h - 33), rotulo, font=MONO(12), fill=(159, 180, 168))
    texto = fmt(valores[-1])
    d.text((x + w - 16 - d.textlength(texto, font=MONO_B(18)), y + h - 38),
           texto, font=MONO_B(18), fill=cor)


def cena(dados, revelado=1.0, alarme=True):
    img = Image.new("RGB", (L, A), (16, 24, 26))
    d = ImageDraw.Draw(img)
    d.text((24, 14), "ARA 941 · SALA DE MONITORAMENTO", font=MONO_B(18),
           fill=(201, 255, 224))
    d.text((24, 42), "Avaliação Contínua de Modelos — série SIMULADA rotulada",
           font=MONO(12.5), fill=(127, 184, 155))
    placa = f"{dados['modelo']} · saúde {dados['saude']}/100"
    d.rounded_rectangle([L - 24 - d.textlength(placa, font=MONO(12)) - 20, 14,
                         L - 24, 44], 4, fill=(232, 226, 207))
    d.text((L - 34 - d.textlength(placa, font=MONO(12)), 22), placa,
           font=MONO(12), fill=(51, 48, 31))
    if dados["status"] == "critico" and alarme:
        d.rounded_rectangle([24, 64, L - 24, 94], 6, fill=(61, 21, 24),
                            outline=(255, 82, 82), width=2)
        d.text((38, 71), f"ALARME: estado crítico — {dados['alertas']} alertas "
               "no período, deriva detectada", font=MONO_B(14),
               fill=(255, 179, 179))
    caixas = [(24, 106, 380, 158), (416, 106, 380, 158),
              (24, 278, 380, 158), (416, 278, 380, 158)]
    for trilha, caixa in zip(TRILHAS, caixas):
        monitor(d, dados, trilha, caixa, revelado)
    return img


def main():
    dados = ler_demo()
    cena(dados).save(RAIZ / "assets" / "print.png")
    quadros = []
    for i in range(24):
        revelado = 0.12 + 0.88 * i / 23
        quadros.append(cena(dados, revelado, alarme=(i % 4 < 3)))
    quadros += [cena(dados, 1.0, alarme=True)] * 6
    quadros[0].save(RAIZ / "assets" / "demo.gif", save_all=True,
                    append_images=quadros[1:], duration=110, loop=0)
    print(f"print.png e demo.gif gerados (status {dados['status']}, "
          f"saúde {dados['saude']}/100, {dados['alertas']} alertas)")


if __name__ == "__main__":
    main()
