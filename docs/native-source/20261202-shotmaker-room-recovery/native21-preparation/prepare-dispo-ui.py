from pathlib import Path
import datetime,hashlib,json,os,re
hub=Path('/Users/markusmueller/Library/Developer/CineGeniusDeviceHub');old=hub/'20261201-dispo-local-ui-r3';new=hub/'20261202-dispo-compact-ui-r1';src=hub/'20261202-native21-shotmaker-dispo/source'
h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
b=json.loads((old/'input-manifest.safe.json').read_bytes());adapt=json.loads((old/'dispo-adaptation.safe.json').read_bytes())
assert not new.exists();new.mkdir()
for n,v in b['inputFiles'].items():
 p=old/n;assert h(p)==v,n;q=new/n;q.parent.mkdir(parents=True,exist_ok=True);q.write_bytes(p.read_bytes())
changes=[]
for row in adapt['exactBindings']:
 if not row['fullSource']:continue
 q=new/row['target'];p=src/row['source'];assert q.exists() and p.exists()
 if h(q)!=h(p):changes.append(row)
 q.write_bytes(p.read_bytes())
# Fresh synthetic roots; all production Context/registry/fence paths remain exact.
identity={'20261201-dispo-local-ui-r3':'20261202-dispo-compact-ui-r1','CineGeniusDispoLocalR3Fixtures':'CineGeniusDispoCompactR1Fixtures','SYNTHETIC_DISPO_LOCAL_R3_ONLY':'SYNTHETIC_DISPO_COMPACT_R1_ONLY','user_DispoLocalR3Synthetic':'user_DispoCompactR1Synthetic','co.cinegenius.dispo.local.synthetic.r3':'co.cinegenius.dispo.compact.synthetic.r1','Dispo Local R3':'Dispo Compact R1','SYNTHETIC DISPO R3':'SYNTHETIC DISPO COMPACT R1'}
for n in b['inputFiles']:
 q=new/n
 if q.suffix in ['.swift','.pbxproj','.plist','.xcscheme']:
  t=q.read_text();z=t
  for a,v in identity.items():z=z.replace(a,v)
  if z!=t:q.write_text(z)
# Ensure every full production binding, except intentionally adapted synthetic fixtures, is exact21.
for row in adapt['exactBindings']:
 if row['fullSource']:assert h(new/row['target'])==h(src/row['source']),row
(new/'RuntimeFixtures').mkdir()
inputs={n:h(new/n) for n in b['inputFiles']}
manifest={'kind':'ACTUAL_DISPO_COMPACT_COMPONENTS_NATIVE21','createdAtUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'templateManifestSHA256':h(old/'input-manifest.safe.json'),'sourceMapSHA256':h(Path('work/native21-shotmaker-dispo-20261202/source-manifest.safe.json')),'changedFullBindingsVsTemplate':changes,'inputFiles':inputs,'fullBindings':adapt['exactBindings'],'declaredPriorExtractionsAndBoundaries':adapt['limits'],'sourceRoot':str(src),'project':b['project'],'scheme':b['scheme'],'cacheReuse':str(old/'DerivedData'),'limits':['Actual new compact review and production parser/controller/store, synthetic accounts/documents and explicit offline boundaries.','Existing SwiftUI WindowGroup is suitable for this Dispo UI check; it is not evidence for the UIKit Shotmaker lifecycle defect.','No private user documents, real account, network provider, phone, sign or install.']}
(new/'inputs.safe.json').write_text(json.dumps(manifest,indent=2,sort_keys=True)+'\n')
print(json.dumps({'newRoot':str(new),'inputs':len(inputs),'fullBindings':sum(x['fullSource'] for x in adapt['exactBindings']),'changedFullBindings':len(changes),'manifestSHA256':h(new/'inputs.safe.json')},indent=2))
