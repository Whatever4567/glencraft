# Writes the final module with the sound bank embedded:  python3 make.py VERSION [OUTFILE]
# (reads glx-playerfoley.src.js next to this file and sfx/foley/foley_bank.ogg + .json from the repo)
import sys, base64, pathlib
here = pathlib.Path(__file__).resolve().parent; root = here.parent.parent
ver = sys.argv[1]; out = sys.argv[2] if len(sys.argv) > 2 else str(root / 'tools/glx-playerfoley.js')
s = (here / 'glx-playerfoley.src.js').read_text()
b = base64.b64encode((root / 'sfx/foley/foley_bank.ogg').read_bytes()).decode()
m = (root / 'sfx/foley/foley_bank.json').read_text().strip()
s = s.replace('__VER__', ver).replace('__BANK_MAP__', m).replace('__BANK_B64__', b)
assert '</script>' not in s
open(out, 'w').write(s); print(out, len(s))
