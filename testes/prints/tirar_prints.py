#!/usr/bin/env python3
"""Tira prints das telas do app com dados de exemplo (nada vai para a internet).

Uso:
  python3 testes/prints/tirar_prints.py            # usa o build que já existe
  python3 testes/prints/tirar_prints.py --build    # gera o build de teste antes

O build de teste usa CICLO_PRINTS=1: o cliente do Supabase vira o falso de
testes/prints/supabase-falso.js, que lê testes/prints/dados-exemplo.json.
Os PNGs vão para testes/prints/saida/ (pasta ignorada pelo git).
"""
import argparse
import json
import os
import subprocess
import threading
import time
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
PASTA_PRINTS = RAIZ / "testes" / "prints"
BUILD = Path("/tmp/ciclo-prints-build")
SAIDA = PASTA_PRINTS / "saida"
PORTA = 8765
BASE = f"http://127.0.0.1:{PORTA}"

# Telas a fotografar: (nome do arquivo, rota). IDs vêm de dados-exemplo.json.
TELAS = [
    ("01-hoje", "/hoje"),
    ("02-treino", "/treino"),
    ("03-exercicios", "/exercicios"),
    ("04-exercicio-agachamento", "/exercicio/agachamento"),
    ("05-modo-treino", "/modo-treino/7a000000-0000-4000-8000-000000000001"),
    ("06-treino-concluido", "/concluido/5b000000-0000-4000-8000-000000000003"),
    ("07-evolucao", "/evolucao"),
    ("08-medicamentos", "/medicamentos"),
    ("09-checkin", "/checkin"),
    ("10-perfil", "/perfil"),
    ("11-pro", "/pro"),
]

# Sinais de tela que não serve para print.
SINAIS_RUIM = ["Algo deu errado", "Não foi possível carregar", "Entre na sua conta", "Criar conta"]

# 2026-12-16 10:00 em São Paulo (-03:00)
DATA_REFERENCIA = datetime(2026, 12, 16, 13, 0, tzinfo=timezone.utc)


def gera_build():
    env = dict(os.environ, CICLO_PRINTS="1")
    subprocess.run(
        ["npx", "expo", "export", "--platform", "web", "--output-dir", str(BUILD)],
        cwd=RAIZ, env=env, check=True,
    )


class Handler(SimpleHTTPRequestHandler):
    """Como o http.server, mas rotas que não são arquivo recebem o index.html (o app é de página única)."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BUILD), **kwargs)

    def send_head(self):
        if not os.path.exists(self.translate_path(self.path)):
            self.path = "/index.html"
        return super().send_head()

    def log_message(self, *args):
        pass


def sobe_servidor():
    servidor = ThreadingHTTPServer(("127.0.0.1", PORTA), Handler)
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    time.sleep(0.5)
    return servidor


def acha_navegador(p):
    # Tenta o Chromium do Playwright; se não existir, usa o Chrome instalado.
    try:
        return p.chromium.launch()
    except Exception:
        return p.chromium.launch(executable_path="/usr/bin/google-chrome")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--build", action="store_true", help="gera o build de teste antes")
    args = ap.parse_args()

    if args.build or not (BUILD / "index.html").exists():
        gera_build()

    dados = json.loads((PASTA_PRINTS / "dados-exemplo.json").read_text(encoding="utf-8"))
    SAIDA.mkdir(parents=True, exist_ok=True)
    servidor = sobe_servidor()
    relatorio = []
    try:
        with sync_playwright() as p:
            navegador = acha_navegador(p)
            contexto = navegador.new_context(
                viewport={"width": 390, "height": 844},
                device_scale_factor=2,
                is_mobile=True,
                has_touch=True,
                locale="pt-BR",
                timezone_id="America/Sao_Paulo",
            )
            # Dados de exemplo disponíveis antes de qualquer script do app rodar.
            contexto.add_init_script(f"window.__DADOS = {json.dumps(dados, ensure_ascii=False)};")
            pagina = contexto.new_page()
            pagina.clock.set_fixed_time(DATA_REFERENCIA)

            erros = []
            pagina.on("pageerror", lambda e: erros.append(f"erro de página: {e}"))
            pagina.on("console", lambda m: erros.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)

            for nome, rota in TELAS:
                erros.clear()
                pagina.goto(BASE + rota, wait_until="networkidle")
                pagina.wait_for_timeout(1500)
                texto = pagina.inner_text("body")
                ruins = [s for s in SINAIS_RUIM if s in texto]
                arquivo = SAIDA / f"{nome}.png"
                pagina.screenshot(path=str(arquivo))
                relatorio.append({
                    "tela": nome,
                    "rota": rota,
                    "arquivo": str(arquivo.relative_to(RAIZ)),
                    "caracteres_visiveis": len(texto.strip()),
                    "sinais_ruins": ruins,
                    "erros_console": list(erros),
                })
                print(f"{nome}: {len(texto.strip())} caracteres, sinais ruins={ruins}, erros={len(erros)}")
            navegador.close()
    finally:
        servidor.shutdown()

    (SAIDA / "relatorio.json").write_text(json.dumps(relatorio, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nPrints em {SAIDA.relative_to(RAIZ)}/ e relatório em relatorio.json")


if __name__ == "__main__":
    main()
