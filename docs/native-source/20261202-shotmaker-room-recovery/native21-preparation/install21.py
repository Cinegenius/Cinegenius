"""Root-only known paired phone update with fresh seven-folder backup, no launch."""
from pathlib import Path,PurePosixPath
import datetime,fcntl,hashlib,json,os,plistlib,subprocess,sys
if not __debug__: raise SystemExit('Python optimization is forbidden')
assert len(sys.argv)==3 and sys.argv[1]=='--execute'
os.umask(0o077);task=Path(__file__).resolve().parent;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();stamp=lambda:datetime.datetime.now(datetime.timezone.utc)
assert not (task/'preparation-only.safe.json').exists(),'Preparation only: a new direct human installation request is required'
assert not (task/'deferred-by-user.safe.json').exists(),'Human deferred device update; wait for explicit resume'
archiveReceipt=task/'archive21.safe.json';assert sha(archiveReceipt)==sys.argv[2]
a=json.loads(archiveReceipt.read_text());assert a['status']=='SIGNED_NATIVE21_ARCHIVE_VERIFIED_NOT_INSTALLED' and a['signatureVerified'] and a['sourceUnchanged'] and a['knownPhoneProvisioned']
readyPath=task/'human-ready.safe.json'
ready=json.loads(readyPath.read_text())
assert ready['status']=='HUMAN_CONFIRMED_SAVED_UNLOCKED_HOME' and ready['archiveReceiptSHA256']==sha(archiveReceipt)
assert datetime.datetime.fromisoformat(ready['confirmedAtUTC'])>=datetime.datetime.fromisoformat(a['endedAtUTC'])
assert ready['directInstallationRequest'] is True and ready['newHumanRequestMessageID'] and ready['newHomeConfirmationMessageID']
assert ready['backupMode']=='fresh_seven_folders'
assert 0<=(stamp()-datetime.datetime.fromisoformat(ready['confirmedAtUTC'])).total_seconds()<=900
prep=task/'source-preparation.safe.json';assert sha(prep)==a['sourcePreparationSHA256'];src=Path(json.loads(prep.read_text())['sourceRoot']);sm=json.loads((task/'source-manifest.safe.json').read_text());assert len(sm)==481 and all(sha(src/n)==h for n,h in sm.items())
pin=task/'bundle-pin.safe.json';assert sha(pin)==a['bundlePinSHA256'];pin=json.loads(pin.read_text());app=Path(a['app']);assert pin['app']==str(app)
def hashes(root):
 out={}
 for p in root.rglob('*'):
  assert not p.is_symlink() and (p.is_dir() or p.is_file())
  if p.is_file():out[str(p.relative_to(root))]=sha(p)
 return out
assert hashes(app)==pin['files'];assert sha(app/'App')==a['binarySHA256']
assert subprocess.run(['codesign','--verify','--deep','--strict',str(app)],capture_output=True).returncode==0
identityPath=Path('/Users/markusmueller/Library/Application Support/CineGeniusPhoneUpdates/Bindings/20261124T140626436197Z-known-iphone-2218.private.json');assert sha(identityPath)=='181103f810392a4f94a6cace4311407988941c1e36bba4b7f8d40232ed43dbaa';identity=json.loads(identityPath.read_text());device=identity['identifier'];bundle='co.cinegenius.app.preview'
helper=Path('work/continuity-camera-20261129/native15-direct-r3/device-update/backup_iphone_persistent_fresh.py').resolve();assert sha(helper)=='3e00955be8e1a64df42eb4a5bace2594b7c916baed6128b6fe558e067397ce84'
privateRoot=Path('/Users/markusmueller/Library/Application Support/CineGeniusPhoneUpdates');lock=(privateRoot/'native-build-install.lock').open('a');fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
private=privateRoot/(stamp().strftime('%Y%m%dT%H%M%S%fZ')+'-iphone-install-21');private.mkdir(mode=0o700)
receipt=task/'iphone-install-21.safe.json';assert not receipt.exists();folders=['Documents','Library/Application Support','Library/Preferences','Library/WebKit','Library/Cookies','Library/kvstore','Library/Saved Application State']
r={'status':'NATIVE21_INSTALL_PREFLIGHT','startedAtUTC':stamp().isoformat(),'version':'1.0','build':'21','archiveReceiptSHA256':sha(archiveReceipt),'sourceMapSHA256':sha(task/'source-manifest.safe.json'),'binarySHA256':a['binarySHA256'],'installed':False,'installationAttempted':False,'launched':False,'uninstalled':False,'reset':False,'dataPreserved':False,'rawDataPrivate':True}
def save():receipt.write_text(json.dumps(r,indent=2)+'\n')
def command(label,args,timeout=40):
 q=subprocess.run(args,capture_output=True,timeout=timeout);(private/(label+'.private.log')).write_bytes(q.stdout+q.stderr);assert q.returncode==0,label;return q
counter=0
def dc(label,args,timeout=40):
 global counter
 counter+=1;label=str(counter)+'-'+label;p=private/(label+'.private.json');command(label,['xcrun','devicectl',*args,'--device',device,'--json-output',str(p),'--quiet'],timeout);q=json.loads(p.read_text());assert q.get('info',{}).get('outcome')=='success';return q['result']
def fresh(expectedBuild):
 x=dc('details',['device','info','details','--timeout','20']);c=x['connectionProperties'];assert x['identifier']==device and x['hardwareProperties']['udid']==identity['udid'] and x['hardwareProperties']['deviceType']=='iPhone' and c['pairingState']=='paired' and c['tunnelState']=='connected' and c['transportType'] in ['wired','localNetwork']
 l=dc('lock',['device','info','lockState','--timeout','16']);assert l['passcodeRequired'] is False
 inv=dc('app',['device','info','apps','--bundle-id',bundle,'--timeout','25']);rows=[v for v in inv['apps'] if v['bundleIdentifier']==bundle];assert len(rows)==1 and rows[0]['version']=='1.0' and str(rows[0]['bundleVersion'])==expectedBuild
 return c['transportType'],rows[0]
def processes(label):return dc(label,['device','info','processes','--timeout','20']).get('runningProcesses',[])
save();stage='fresh-device'
try:
 transport,old=fresh('20');r.update(priorBuild='20',priorVersion='1.0',knownDeviceVerified=True,transport=transport,unlocked=True);save()
 # The human freshly confirmed drafts saved and Home. Terminate only this
 # installed bundle's exact executable when the device inventory provides it.
 from urllib.parse import urlparse,unquote
 def device_path(value):
  value=unquote(urlparse(value).path)
  return value[len('/private'):] if value.startswith('/private/var/') else value
 appURL=old.get('url')
 if isinstance(appURL,str):
  path=device_path(appURL).rstrip('/')+'/App'
  mine=[p for p in processes('before-stop') if isinstance(p.get('executable'),str) and device_path(p['executable'])==path]
  assert len(mine)<=1
  if mine:dc('graceful-stop',['device','process','terminate','--pid',str(mine[0]['processIdentifier']),'--timeout','20'])
  assert not [p for p in processes('after-stop') if device_path(p.get('executable',''))==path]
  r['priorProcessAbsentBeforeBackup']=True
 else:raise RuntimeError('installed_executable_path_unavailable')
 stage='fresh-seven-folder-backup';r['status']='NATIVE21_FRESH_BACKUP_RUNNING';save();print('Fresh backup of all seven persistent folders started.',flush=True)
 copy=private/helper.name;copy.write_bytes(helper.read_bytes());assert sha(copy)==sha(helper);command('fresh-backup',[sys.executable,str(copy)],1250)
 br=private/'fresh-persistent-backup-iphone-tf4.safe.json';b=json.loads(br.read_text());assert b['complete'] and b['localExportRehashed'] and b['fileCount']>0 and b['supportFileCount']>0 and not b['absentFolders'] and {v['folder'] for v in b['folderResults'] if v['complete']}==set(folders)
 root=Path(b['privateDirectory']).resolve();assert root.is_relative_to(Path('/Users/markusmueller/Library/Application Support/CineGeniusPhoneBackups').resolve());mf=root/'file-manifest.private.json';assert sha(mf)==b['manifestSHA256'];files=json.loads(mf.read_text())['files'];assert len(files)==b['fileCount']
 for n,v in files.items():
  rel=PurePosixPath(n);assert not rel.is_absolute() and '..' not in rel.parts and '\\' not in n;p=root/'app-container'/n;assert p.resolve().is_relative_to((root/'app-container').resolve()) and sha(p)==v['sha256'] and p.stat().st_size==v['bytes']
 plans=[n for n in files if n.startswith('Library/Application Support/') and 'FloorPlans' in PurePosixPath(n).parts and n.endswith('.json')]
 r.update(backupFiles=len(files),backupFolders=7,backupReceiptSHA256=sha(br),backupManifestSHA256=sha(mf),savedPlanArchivesBefore=len(plans),deviceAtomicSnapshot=False);save()
 stage='immediate-preinstall';fresh('20');assert hashes(app)==pin['files'] and sha(archiveReceipt)==sys.argv[2]
 assert 0<=(stamp()-datetime.datetime.fromisoformat(ready['confirmedAtUTC'])).total_seconds()<=900
 age=(stamp()-datetime.datetime.fromisoformat(b['completedAtUTC'])).total_seconds();assert 0<=age<=90
 r.update(status='NATIVE21_INSTALLING',backupAgeSecondsAtInstall=age,installationAttempted=True);save();print('Fresh backup verified; installing the signed in-place update.',flush=True)
 stage='install';dc('install',['device','install','app',str(app),'--timeout','150'],165);r.update(installed=True,status='NATIVE21_INSTALLED_COMPARING_BEFORE_FIRST_LAUNCH');save();fresh('21')
 stage='postinstall-data-comparison';different=[];checked={};afterMaps={}
 for folder in folders:
  dest=private/('after-'+folder.replace('/','-'));dest.mkdir(mode=0o700);dc('copy-after',['device','copy','from','--domain-type','appDataContainer','--domain-identifier',bundle,'--source',folder,'--destination',str(dest),'--timeout','150'],165)
  actual=hashes(dest);expected={n[len(folder)+1:]:v['sha256'] for n,v in files.items() if n.startswith(folder+'/')};checked[folder]=len(expected);afterMaps[folder]=actual
  different.extend(folder+'/'+n for n in set(expected)|set(actual) if expected.get(n)!=actual.get(n))
  print('Compared persistent folders: '+str(len(checked))+'/7',flush=True)
 preserved=sum(afterMaps['Library/Application Support'].get(n[len('Library/Application Support/') :])==files[n]['sha256'] for n in plans)
 (private/'comparison.private.json').write_text(json.dumps({'differences':different,'byFolder':checked},indent=2)+'\n');r.update(persistentFilesChecked=sum(checked.values()),filesCheckedByFolder=checked,documentsAndSupportFilesChecked=checked['Documents']+checked['Library/Application Support'],differingFiles=len(different),dataPreserved=not different,savedPlanArchivesAfter=preserved,savedPlanArchivesPreserved=preserved==len(plans));save()
 assert not different and sum(checked.values())==len(files) and preserved==len(plans)
 fresh('21');r.update(status='NATIVE21_INSTALLED_ALL_SEVEN_FOLDERS_VERIFIED_BEFORE_FIRST_LAUNCH',verifiedBeforeFirstLaunch=True,completedAtUTC=stamp().isoformat());save();print(json.dumps(r,indent=2),flush=True)
except Exception as e:
 r.update(status='NATIVE21_UPDATE_STOPPED_REQUIRES_REVIEW',failedStage=stage,failureClass=type(e).__name__,failureCode=str(e) if isinstance(e,RuntimeError) else 'private_detail',completedAtUTC=stamp().isoformat());save();print(json.dumps(r,indent=2));raise
