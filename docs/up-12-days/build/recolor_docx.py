"""Copy a supplied Word file into UP colours, text and layout untouched.

    python -I recolor_docx.py "<in>.docx" "<out>.docx"

Swaps the kit's teal/slate palette for UP navy and orange in the document and
its styles. The only text change: "teal" (the bracket colour the instructions
name) becomes "orange", so the instruction still matches what the reader sees.
"""
import re
import sys
import zipfile

SWAP = {
    '138A86': 'FF6A00',  # teal accent -> UP orange
    '17324D': '0B1233',  # dark slate -> UP navy
    '243447': '1D2340',  # body ink
    '637381': '5B6280',  # muted text
    'D9E1E8': 'E7E4DC',  # rules
    'F6F8FA': 'FAF7F0',  # panel fill -> cream
    'E8F4F2': 'FFF1E6',  # teal tint -> orange tint
}
PARTS = ('word/document.xml', 'word/styles.xml', 'word/numbering.xml', 'word/header', 'word/footer')

src, out = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(src) as zin, zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as zout:
    for item in zin.infolist():
        data = zin.read(item.filename)
        if item.filename.startswith(PARTS):
            s = data.decode('utf-8')
            s = re.sub('|'.join(SWAP), lambda m: SWAP[m.group(0)], s)
            if item.filename == 'word/document.xml':
                s = s.replace('teal bracket', 'orange bracket').replace('teal [bracket]', 'orange [bracket]')
            data = s.encode('utf-8')
        zout.writestr(item, data)
print('recoloured', out)
