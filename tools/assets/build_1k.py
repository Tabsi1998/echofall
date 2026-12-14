"""Erzeugt zu jeder Textur in public/assets/tex/<id>/ eine 1K-Fassung in <id>/1k/.
Das Spiel startet mit den kleinen Dateien und tauscht sie im Hintergrund gegen die grossen (src/render/materials.ts).
Aufruf: python tools/assets/build_1k.py   (braucht ffmpeg im PATH)"""
import pathlib, subprocess, sys
root = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'tex'
def width(f):
    return int(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width', '-of', 'csv=p=0', str(f)], capture_output=True, text=True, check=True).stdout.strip())
n = 0
ids = set()
for src in sorted(root.glob('*/*.webp')):
    out = src.parent / '1k' / src.name
    if width(src) <= 1024: continue  # schon klein: keine zweite Fassung
    ids.add(src.parent.name)
    if out.exists() and out.stat().st_mtime >= src.stat().st_mtime: continue
    out.parent.mkdir(exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-vf', "scale='min(1024,iw)':-2:flags=lanczos", '-c:v', 'libwebp', '-quality', '84', str(out)], check=True)
    n += 1
lst = pathlib.Path(__file__).resolve().parents[2] / 'src' / 'render' / 'tex1k.ts'
lst.write_text('// Erzeugt von tools/assets/build_1k.py: Textursätze mit kleiner Startfassung in <id>/1k/\nexport const SMALL = new Set(' + repr(sorted(ids)).replace("'", '"') + ')\n', encoding='utf-8', newline='\n')
print(n, 'Dateien erzeugt,', len(ids), 'Sätze mit 1K-Fassung')
