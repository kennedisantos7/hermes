"""Confere se todo CSS/JS do index.html antigo (git) está nos arquivos de painel/static (ignorando espaços)."""
import collections, glob, subprocess, sys
O = subprocess.run(["git", "show", (sys.argv[1] if len(sys.argv) > 1 else "HEAD") + ":painel/index.html"],
                   capture_output=True, text=True, encoding="utf-8").stdout.split("\n")
ini_css, fim_css = O.index("<style>"), O.index("</style>")
blocos = [O[ini_css + 1:fim_css]]
i = 0
while True:
    try: a = O.index("<script>", i)
    except ValueError: break
    b = O.index("</script>", a); blocos.append(O[a + 1:b]); i = b
orig = [l for bl in blocos for l in bl if l.strip()]
novo = [l for f in sorted(glob.glob("painel/static/*/*")) for l in open(f, encoding="utf-8").read().split("\n") if l.strip()]
norm = lambda s: "".join(s.split())
a, b = collections.Counter(map(norm, orig)), collections.Counter(map(norm, novo))
print(f"linhas originais: {len(orig)} | nos arquivos novos: {len(novo)}")
print("FALTANDO:", sum((a - b).values()), list((a - b))[:10])
print("A MAIS:", sum((b - a).values()), list((b - a))[:10])
