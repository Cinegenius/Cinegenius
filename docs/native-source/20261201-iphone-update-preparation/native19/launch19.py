"""Root-only ordinary launch after the verified Native19 in-place update."""
from pathlib import Path
from urllib.parse import urlparse,unquote
import datetime,fcntl,hashlib,json,os,subprocess,sys

if not __debug__: raise SystemExit('Python optimization is forbidden')
assert len(sys.argv)==3 and sys.argv[1]=='--execute'
os.umask(0o077)
task=Path(__file__).resolve().parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
stamp=lambda:datetime.datetime.now(datetime.timezone.utc)
assert not (task/'preparation-only.safe.json').exists(),'Preparation only: no current device launch authorization'
assert not (task/'deferred-by-user.safe.json').exists(),'Human deferred device update; wait for explicit resume'
ip=task/'iphone-install-19.safe.json'
assert sha(ip)==sys.argv[2]
installed=json.loads(ip.read_text())
assert installed['version']=='1.0' and installed['build']=='19'
assert installed['archiveReceiptSHA256']==sha(task/'archive19.safe.json')
assert installed['status']=='NATIVE19_INSTALLED_ALL_SEVEN_FOLDERS_VERIFIED_BEFORE_FIRST_LAUNCH'
assert installed['installed'] and installed['dataPreserved'] and installed['verifiedBeforeFirstLaunch']
assert installed['differingFiles']==0 and len(installed['filesCheckedByFolder'])==7
assert installed['persistentFilesChecked']>0 and installed['savedPlanArchivesPreserved']
assert installed['savedPlanArchivesBefore']==installed['savedPlanArchivesAfter']
identityPath=Path('/Users/markusmueller/Library/Application Support/CineGeniusPhoneUpdates/Bindings/20261124T140626436197Z-known-iphone-2218.private.json')
assert sha(identityPath)=='181103f810392a4f94a6cace4311407988941c1e36bba4b7f8d40232ed43dbaa'
identity=json.loads(identityPath.read_text());device=identity['identifier'];bundle='co.cinegenius.app.preview'
root=Path('/Users/markusmueller/Library/Application Support/CineGeniusPhoneUpdates')
lock=(root/'native-build-install.lock').open('a');fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
private=root/(stamp().strftime('%Y%m%dT%H%M%S%fZ')+'-native19-first-launch');private.mkdir(mode=0o700)
receipt=task/'first-launch19.safe.json';assert not receipt.exists()
record={'status':'NATIVE19_FIRST_LAUNCH_PREFLIGHT','atUTC':stamp().isoformat(),'version':'1.0','build':'19','installReceiptSHA256':sha(ip),'verifiedBeforeFirstLaunch':True,'priorSevenFolderDifferences':0,'launchInvoked':False,'launched':False,'deviceHub':False,'phoneUITaps':False,'screenObserved':False,'cameraTested':False,'arguments':[],'runnerSHA256':sha(Path(__file__))}
def save():receipt.write_text(json.dumps(record,indent=2)+'\n')
counter=0
def dc(label,args):
 global counter
 counter+=1;p=private/(str(counter)+'-'+label+'.private.json')
 command=['xcrun','devicectl',*args,'--device',device,'--timeout','30','--json-output',str(p),'--quiet']
 q=subprocess.run(command,capture_output=True,timeout=40)
 (private/(str(counter)+'-'+label+'.private.log')).write_bytes(q.stdout+q.stderr)
 assert q.returncode==0,label
 data=json.loads(p.read_text());assert data.get('info',{}).get('outcome')=='success'
 return data['result']
def devicePath(value):
 value=unquote(urlparse(value).path)
 return value[len('/private'):] if value.startswith('/private/var/') else value
save()
try:
 details=dc('details',['device','info','details']);connection=details['connectionProperties']
 assert details['identifier']==device and details['hardwareProperties']['udid']==identity['udid']
 assert details['hardwareProperties']['deviceType']=='iPhone' and connection['pairingState']=='paired'
 assert connection['tunnelState']=='connected' and connection['transportType'] in ['wired','localNetwork']
 assert dc('lock',['device','info','lockState'])['passcodeRequired'] is False
 apps=dc('app',['device','info','apps','--bundle-id',bundle])['apps'];rows=[a for a in apps if a['bundleIdentifier']==bundle]
 assert len(rows)==1 and rows[0]['version']=='1.0' and str(rows[0]['bundleVersion'])=='19'
 executable=devicePath(rows[0]['url']).rstrip('/')+'/App'
 def ownProcesses():return [p for p in dc('processes',['device','info','processes']).get('runningProcesses',[]) if devicePath(p.get('executable',''))==executable]
 mine=ownProcesses();assert len(mine)<=1
 if mine:
  record.update(status='NATIVE19_ALREADY_RUNNING_AFTER_VERIFIED_UPDATE',alreadyRunning=True,processIdentifier=mine[0]['processIdentifier'],launched=True)
 else:
  resultPath=private/'launch.private.json'
  command=['xcrun','devicectl','device','process','launch','--device',device,'--timeout','30','--json-output',str(resultPath),'--quiet',bundle]
  record['launchInvoked']=True;save()
  q=subprocess.run(command,capture_output=True,timeout=40);(private/'launch.private.log').write_bytes(q.stdout+q.stderr)
  assert q.returncode==0
  result=json.loads(resultPath.read_text());assert result.get('info',{}).get('outcome')=='success'
  result=result['result'];process=result.get('process',result);pid=process['processIdentifier']
  assert isinstance(pid,int) and not isinstance(pid,bool) and pid>0
  record.update(appleLaunchAcknowledged=True,processIdentifier=pid);save()
  mine=ownProcesses();assert len(mine)==1 and mine[0]['processIdentifier']==pid
  record.update(status='NATIVE19_CLI_START_ACKNOWLEDGED_RUNNING_NO_UI_OBSERVATION',launched=True,alreadyRunning=False)
 record.update(completedAtUTC=stamp().isoformat(),transport=connection['transportType']);save();print(json.dumps(record,indent=2))
except Exception as error:
 record.update(status='NATIVE19_FIRST_LAUNCH_REVIEW_REQUIRED',failureClass=type(error).__name__,completedAtUTC=stamp().isoformat());save();raise
