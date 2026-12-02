from pathlib import Path
import datetime,fcntl,hashlib,json,subprocess
r=Path('/Users/markusmueller/Library/Developer/CineGeniusDeviceHub/20261202-dispo-compact-ui-r1');p=r/'inputs.safe.json';h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();b=json.loads(p.read_bytes());assert h(p)=='4546e8414ef19c93ba4430ba14a39e52a97fc833059c17a19258e24813d658ab'
for n,v in b['inputFiles'].items():assert h(r/n)==v,n
lock=Path('/Users/markusmueller/Library/Application Support/CineGeniusPhoneUpdates/native-build-install.lock').open('a');fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
assert subprocess.run(['pgrep','-x','xcodebuild'],capture_output=True).returncode==1
out=r/'build-evidence-current';out.mkdir();start=datetime.datetime.now(datetime.timezone.utc).isoformat()
cmd=['xcodebuild','-project',str(r/b['project']),'-scheme',b['scheme'],'-configuration','Debug','-destination','platform=macOS,variant=Mac Catalyst,arch=arm64','-derivedDataPath',b['cacheReuse'],'-jobs','1','-skipPackageUpdates','-disableAutomaticPackageResolution','CODE_SIGNING_ALLOWED=NO','CODE_SIGNING_REQUIRED=NO','build']
with (out/'build.log').open('wb') as log:q=subprocess.run(cmd,stdout=log,stderr=subprocess.STDOUT,timeout=1200)
unchanged=all(h(r/n)==v for n,v in b['inputFiles'].items());passed=q.returncode==0 and '** BUILD SUCCEEDED **' in (out/'build.log').read_text(errors='replace') and unchanged
rec={'status':'DISPO_COMPACT_CATALYST_BUILT_NOT_GUI_ACCEPTED' if passed else 'FAILED','startedAtUTC':start,'endedAtUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'exitCode':q.returncode,'inputs':len(b['inputFiles']),'manifestSHA256':h(p),'inputsUnchanged':unchanged,'logSHA256':h(out/'build.log'),'command':cmd,'device':False,'GUI':False,'signing':False,'installation':False}
(out/'result.safe.json').write_text(json.dumps(rec,indent=2)+'\n');print(json.dumps(rec,indent=2));raise SystemExit(0 if passed else 1)
