"""Extract the 619 ancient-text entry boundaries from the supplied source EPUB.
This accepts the edition's structural classes, strips notes/modern translation and
substitutes the frozen glyph map. It never exports images, title pages or the EPUB."""
import argparse, json, pathlib, re, zipfile
import xml.etree.ElementTree as ET
ROOT=pathlib.Path(__file__).resolve().parents[1]
def loc(x): return x.tag.split('}')[-1]
def plain(x):
    parts=[x.text or '']
    for c in x:
        if loc(c)=='a' and re.fullmatch(r'ch\d+.*-back',c.get('id','')):
            pass
        elif loc(c)=='img':
            if c.get('class')=='kindle-cn-inline-character':parts.append('〖'+pathlib.PurePosixPath(c.get('src')).stem+'〗')
            elif c.get('style')=='height:0.1em':pass
            else:parts.append('〖图〗')
        else:parts.append(plain(c))
        parts.append(c.tail or '')
    return ''.join(parts)
def ingest(path):
    glyphs=json.loads((ROOT/'data/glyphs.json').read_text(encoding='utf8'))
    entries=[]
    with zipfile.ZipFile(path) as z:
        for i in range(5,27):
            name=f'OEBPS/Text/part{i:04}.xhtml';body=next(x for x in ET.fromstring(z.read(name)).iter() if loc(x)=='body')
            cat=volume='';pending=[]
            for el in body:
                tag=loc(el);cls=el.get('class','');raw=''.join(el.itertext()).strip()
                if tag=='h1':cat=volume=raw
                elif tag=='h2':volume=raw
                elif tag=='p' and not cls and raw:pending.append(plain(el).strip())
                elif tag=='h4' and raw=='【译文】':
                    assert pending,(name,'missing original block')
                    if i<=22:section='正编';category=cat;vol=volume
                    elif i<=25:section='补笔谈';category=volume;vol=cat
                    else:section='续笔谈';category='续笔谈';vol='续笔谈十一篇'
                    text='\n'.join(pending);pending=[]
                    gs=sorted(set(re.findall(r'〖(image\d+)〗',text)))
                    text=re.sub(r'〖(image\d+)〗',lambda m:glyphs[m[1]]['rendering'],text).replace('〖图〗','〔原文图形〕')
                    note=any(glyphs[k]['rendering'].startswith('〔') for k in gs) or '〔原文图形〕' in text
                    entries.append(dict(id=f'MX{len(entries)+1:03}',section=section,category=category,volume=vol,text=text,glyphs=gs,glyph_note=note))
            assert not pending,(name,'orphaned original block')
    assert len(entries)==619
    return entries

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('epub',type=pathlib.Path);parser.add_argument('output',type=pathlib.Path);a=parser.parse_args()
    result=ingest(a.epub);a.output.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8');print(len(result))
