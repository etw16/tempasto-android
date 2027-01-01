# Baut www/ aus der Web-Version: python3 tools/make_www.py tempasto.html
# Die Sprachversionen (en, it, fr, es) entstehen mit tools/i18n/build_lang.py.
# Ergebnis: www/index.html (Deutsch) und www/<sprache>.html. Die App wählt die Sprache selbst.
import sys, os, re, json, shutil, subprocess, tempfile
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DE=sys.argv[1] if len(sys.argv)>1 else os.path.join(root,'..','tempasto','tempasto.html')
LANGS=['en','it','fr','es']
SRCS={}
for L in LANGS:
    SRCS[L]=os.path.join(tempfile.gettempdir(),f'tempasto-{L}.html')
    subprocess.run([sys.executable,os.path.join(root,'tools','i18n','build_lang.py'),L,SRC_DE,SRCS[L]],check=True,stdout=subprocess.DEVNULL)
# Vorschau mit noch nicht freigegebenen Fotos: TP_FOTOS=<Ordner mit pz/, pze/, world/ und living/> TP_OUT=<Zielordner>. Ohne beides entsteht www/.
www=os.environ.get('TP_OUT') or os.path.join(root,'www'); os.makedirs(os.path.join(www,'fonts'),exist_ok=True)
F=[('Bricolage Grotesque','bricolage-grotesque',[600,800]),('Figtree','figtree',[400,500,600,700]),('IBM Plex Mono','ibm-plex-mono',[500,600])]
css=''
for fam,pkg,ws in F:
    for w in ws:
        fn=f'{pkg}-latin-{w}-normal.woff2'
        shutil.copy(os.path.join(root,'node_modules','@fontsource',pkg,'files',fn),os.path.join(www,'fonts',fn))
        css+=f"@font-face{{font-family:'{fam}';font-style:normal;font-weight:{w};font-display:swap;src:url(fonts/{fn}) format('woff2')}}\n"
shutil.copy(os.path.join(root,'node_modules','@capacitor','core','dist','capacitor.js'),os.path.join(www,'capacitor.js'))
shutil.copy(os.path.join(root,'tools','bridge.js'),os.path.join(www,'bridge.js'))
shutil.copytree(os.path.join(root,'tempasto','img'),os.path.join(www,'img'),dirs_exist_ok=True)
if os.environ.get('TP_FOTOS'):shutil.copytree(os.environ['TP_FOTOS'],os.path.join(www,'img'),dirs_exist_ok=True)
FOTOS=sorted(f'{d}/{f[:-5]}' for d in('pz','pze','world','living') if os.path.isdir(os.path.join(www,'img',d)) for f in os.listdir(os.path.join(www,'img',d)) if f.endswith('.webp'))
def page(srcfile,out,lang):
    src=open(srcfile,encoding='utf-8').read()
    # Google Fonts raus, lokale Schriften rein
    src=re.sub(r'<link rel="preconnect"[^>]*>\s*','',src)
    src=re.sub(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com[^>]*>\s*','',src)
    assert 'fonts.googleapis' not in src
    title=re.search(r'<title>.*?</title>',src).group(0); src=src.replace(title,'',1)
    html=f'''<!doctype html>
<html lang="{lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light">
{title}
<style>{css}html,body{{background:#F3F4EF}}html[data-appearance=espresso],html[data-appearance=espresso] body{{background:#1B1A17}}</style>
<script>window.TEMPASTO_PAGES={{de:'index.html',en:'en.html',it:'it.html',fr:'fr.html',es:'es.html'}};window.TP_FOTOS={json.dumps(FOTOS)};</script>
<script src="capacitor.js"></script>
<script src="bridge.js"></script>
</head><body>
{src}
</body></html>'''
    open(os.path.join(www,out),'w',encoding='utf-8').write(html)
    print('www/'+out, len(html)//1024, 'KB')
page(SRC_DE,'index.html','de')
for L in LANGS:page(SRCS[L],L+'.html',L)
