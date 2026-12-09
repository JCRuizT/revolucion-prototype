"""Verificación previa al commit: sin íconos en los .md (salvo los croquis) y sin .docx."""
import re
import subprocess
import sys

# Sin excepciones: aquí no hay croquis.
EXCEPCIONES = set()
ICONOS = re.compile("[\U0001F000-\U0001FFFF☀-➿⭐✅❌️]")


sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def git(*args):
    return subprocess.run(["git", *args], capture_output=True, check=True).stdout


archivos = git("diff", "--cached", "--name-only", "--diff-filter=ACM", "-z").decode("utf-8").split("\0")
errores = []
for ruta in filter(None, archivos):
    ruta = ruta.replace("\\", "/")
    if ruta.lower().endswith(".docx"):
        errores.append(f"{ruta}: los .docx no se versionan, pasa el contenido a .md")
    elif ruta.lower().endswith(".md") and ruta not in EXCEPCIONES:
        texto = git("show", f":{ruta}").decode("utf-8", errors="replace")
        for numero, linea in enumerate(texto.splitlines(), 1):
            m = ICONOS.search(linea)
            if m:
                errores.append(f"{ruta}:{numero}: ícono '{m.group(0)}' no permitido fuera del croquis")
if errores:
    print("\n".join(errores))
    sys.exit(1)
