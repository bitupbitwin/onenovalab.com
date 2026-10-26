from pathlib import Path
from fontTools.ttLib import TTFont
import json
root=Path(__file__).resolve().parents[2]
fonts=root/'apps/portal-web/public/tools-static/excalidraw/fonts'
result={}
for folder in sorted(fonts.iterdir()):
    if not folder.is_dir():
        continue
    source=next(folder.glob('*.woff2'),None)
    if source is None:
        continue
    font=TTFont(source)
    names={}
    for entry in font['name'].names:
        if entry.nameID in (0,8,9,13,14):
            text=entry.toUnicode()
            names.setdefault(str(entry.nameID),[])
            if text not in names[str(entry.nameID)]:
                names[str(entry.nameID)].append(text)
    result[folder.name]=names
output=root/'integrations/licenses/excalidraw-font-metadata.json'
output.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Extracted embedded copyright/license records for '+str(len(result))+' font families.')
for family,data in result.items():
    print(family+': '+str(data.get('13',['No embedded license text']))[:200])
