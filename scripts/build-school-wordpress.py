"""Build the optional WordPress download from reviewed source and shared catalogs."""
from pathlib import Path
import json, zipfile
root=Path(__file__).resolve().parent.parent
plugin=root/'integrations/wordpress/cinegenius-school-sync'
(plugin/'languages').mkdir(parents=True,exist_ok=True)
for catalog in sorted((root/'messages').glob('*.json')):
 strings=json.loads(catalog.read_text())['WebsiteSync']
 (plugin/'languages'/(catalog.stem+'.json')).write_text(json.dumps({k:strings[k] for k in ['title','pushHelp','invalid','token']},ensure_ascii=False,indent=2)+'\n')
destination=root/'public/integrations/cinegenius-school-sync.zip'
destination.parent.mkdir(parents=True,exist_ok=True)
with zipfile.ZipFile(destination,'w',compression=zipfile.ZIP_DEFLATED) as archive:
 for path in [plugin/'cinegenius-school-sync.php',*sorted((plugin/'languages').glob('*.json'))]:
  entry=zipfile.ZipInfo('cinegenius-school-sync/'+str(path.relative_to(plugin)),(2026,12,10,0,0,0));entry.compress_type=zipfile.ZIP_DEFLATED;entry.external_attr=0o644<<16
  archive.writestr(entry,path.read_bytes())
print('WordPress download built from source and all language catalogs.')
