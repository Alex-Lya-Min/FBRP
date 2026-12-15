"""Package the checked-in Figma runtime without including local files."""
from pathlib import Path
import hashlib, re, zipfile

root = Path(__file__).resolve().parents[1]
parts = ['manifest.json', 'code.js', 'ui.html', 'README.txt', 'code.ts']
version = re.search(r"""\bBUILD\s*=\s*['"]([0-9a-zA-Z.-]+)['"]""", (root/'code.js').read_text(encoding='utf-8')).group(1)
target = root/'dist'
target.mkdir(exist_ok=True)
name = 'Banner-Generator-' + version
out = target/(name+'.zip')
with zipfile.ZipFile(out,'w') as archive:
    for part in parts:
        data = (root/part).read_bytes()
        archive.writestr(zipfile.ZipInfo(name+'/'+part), data, zipfile.ZIP_DEFLATED, 9)
with zipfile.ZipFile(out) as archive:
    if archive.testzip() or len(archive.infolist()) != len(parts):
        raise SystemExit('Invalid package')
    for part in parts:
        if archive.read(name+'/'+part) != (root/part).read_bytes():
            raise SystemExit('Mismatched file '+part)
print(hashlib.sha256(out.read_bytes()).hexdigest(), out.name)
