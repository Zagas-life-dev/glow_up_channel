"""Make the printed workbook PDF fillable.

    python -I fillable.py "<file>.pdf"

Chrome prints the fill-in areas as plain shapes. brand-v2.css paints them in two
reserved colours (#FEFDFA = text box, #FEFDF9 = checkbox); this finds every shape
in those colours and lays a typeable PDF form field on top. Works in Adobe
Reader, Chrome, Edge and most phone PDF apps.
"""
import sys

import pymupdf

TEXT = (0xFE, 0xFD, 0xFA)
CHECK = (0xFE, 0xFD, 0xF9)


def colour(fill):
    return tuple(round(c * 255) for c in fill) if fill else None


path = sys.argv[1]
doc = pymupdf.open(path)
n_text = n_check = 0
for pno, page in enumerate(doc):
    seen = []
    for dr in page.get_drawings():
        c = colour(dr.get('fill'))
        if c not in (TEXT, CHECK):
            continue
        r = dr['rect']
        if r.width < 6 or r.height < 6:
            continue
        # The same box can be painted more than once (rounded corners, clipping).
        if any(abs(r.x0 - s.x0) < 2 and abs(r.y0 - s.y0) < 2 and abs(r.x1 - s.x1) < 2 and abs(r.y1 - s.y1) < 2 for s in seen):
            continue
        seen.append(r)
        w = pymupdf.Widget()
        if c == CHECK:
            n_check += 1
            w.field_type = pymupdf.PDF_WIDGET_TYPE_CHECKBOX
            w.field_name = f'tick_{pno + 1}_{n_check}'
            w.rect = pymupdf.Rect(r.x0 + 1, r.y0 + 1, r.x1 - 1, r.y1 - 1)
            w.border_width = 0
            w.text_color = (1, 0.416, 0)
        else:
            n_text += 1
            w.field_type = pymupdf.PDF_WIDGET_TYPE_TEXT
            w.field_name = f'answer_{pno + 1}_{n_text}'
            w.rect = pymupdf.Rect(r.x0 + 2, r.y0 + 1.5, r.x1 - 2, r.y1 - 1.5)
            if r.height > 22:
                w.field_flags = pymupdf.PDF_TX_FIELD_IS_MULTILINE
            w.text_font = 'Helv'
            w.text_fontsize = 0 if r.height <= 22 else 9
            w.text_color = (0.043, 0.071, 0.2)
            w.border_width = 0
        page.add_widget(w)

tmp = path + '.tmp.pdf'
doc.save(tmp, garbage=3, deflate=True)
doc.close()
import os
os.replace(tmp, path)
print(f'fillable: {n_text} text fields, {n_check} checkboxes')
