"""Genera index.html incrustando src/data.json en src/template.html."""
import json, pathlib
root = pathlib.Path(__file__).resolve().parent
data = json.loads((root / "data.json").read_text(encoding="utf-8"))
js = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
html = (root / "template.html").read_text(encoding="utf-8").replace("__DATA__", js, 1)
(root.parent / "index.html").write_text(html, encoding="utf-8")
print("index.html", len(html.encode()), "bytes")
