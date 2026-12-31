"""Makes src/fonts/tsuriai-drawing.woff2 from D-DIN Regular (Datto, SIL Open Font License 1.1): only the letters in use, with a real minus sign, under a name of its own as the licence asks.
pip install fonttools brotli ; python scripts/font.py D-DIN-PRO-400-Regular.otf"""
import pathlib
import sys
from fontTools import subset
from fontTools.ttLib import TTFont

NAME, KEEP = 'Tsuriai Drawing', ''.join(map(chr, range(0x20, 0x7F))) + 'ÁÉÍÓÚÜÑáéíóúüñ°·×±²³–—…«»“”‘’½¼−'
font = TTFont(sys.argv[1])
for table in font['cmap'].tables:
    if table.isUnicode() and 0x2013 in table.cmap:
        table.cmap.setdefault(0x2212, table.cmap[0x2013])
options = subset.Options(); options.layout_features = ['kern']; options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
cut = subset.Subsetter(options); cut.populate(text=KEEP); cut.subset(font)
words = {0: 'Copyright (c) 2017 Datto Inc. (https://www.datto.com/fonts/d-din), with Reserved Font Name "D-DIN". Changed for Tsuriai.', 1: NAME, 3: f'{NAME} 1.0', 4: NAME, 6: NAME.replace(' ', ''), 13: 'This Font Software is licensed under the SIL Open Font License, Version 1.1.', 14: 'https://openfontlicense.org'}
for record in font['name'].names:
    if record.nameID in words:
        record.string = words[record.nameID]
cff = font['CFF '].cff; cff.fontNames[0] = NAME.replace(' ', ''); top = cff.topDictIndex[0]; top.FullName = top.FamilyName = NAME; top.Notice = words[0]
if hasattr(top, 'Copyright'):
    top.Copyright = words[0]
font['OS/2'].fsType = 0  # the licence lets anyone embed it
font.flavor = 'woff2'; out = pathlib.Path(__file__).parent.parent / 'src/fonts/tsuriai-drawing.woff2'; font.save(out); print(out, out.stat().st_size, 'bytes')
