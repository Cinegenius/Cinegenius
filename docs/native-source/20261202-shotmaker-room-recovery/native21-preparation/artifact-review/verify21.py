from pathlib import Path
import argparse,datetime,hashlib,json,os,plistlib,re,subprocess,tempfile
if not __debug__: raise SystemExit('Optimized Python forbidden')
p=argparse.ArgumentParser();p.add_argument('--phase',required=True,choices=['archive']);args=p.parse_args()
task=Path(__file__).resolve().parent.parent;out=Path(__file__).resolve().parent
hub=Path('/Users/markusmueller/Library/Developer/CineGeniusDeviceHub');external=hub/'20261202-native21-shotmaker-dispo';src=external/'source';prior=hub/'20261201-native20-project-create/source'
h=lambda b:hashlib.sha256(b).hexdigest();hf=lambda p:h(p.read_bytes());load=lambda p:json.loads(p.read_bytes())
def require(test,message):
 if not test: raise RuntimeError(message)
def mapping(root):
 result={}
 for f in sorted(root.rglob('*')):
  assert not f.is_symlink()
  if f.is_file():
   assert f.stat().st_nlink==1
   result[str(f.relative_to(root))]=hf(f)
 return result
prepPath=task/'source-preparation.safe.json';prep=load(prepPath);targetMapPath=task/'source-manifest.safe.json';targetMap=load(targetMapPath)
assert hf(targetMapPath)==prep['sourceMapSHA256']=='df190a15654eef7a0e269c08efce27bf95e6de7bb56415d4bda46b3ceb9c0597'
assert prep['sourceRoot']==str(src) and prep['inputCount']==481 and prep['build']=='21' and prep['version']=='1.0'
assert len(targetMap)==481 and mapping(src)==targetMap
basePath=task.parent/'native20-project-create-20261201/source-manifest.safe.json';assert hf(basePath)=='2ea32a923ae2f5af6f4779e15a52649921380d41fe317fced875cee07330d753';base=load(basePath);assert mapping(prior)==base
assert set(base)==set(targetMap)
changed=sorted(n for n in targetMap if base[n]!=targetMap[n]);assert changed==prep['onlyChangedPathsVsNative20'] and len(changed)==6
assert len(prep['functionalChanges'])==4 and len(prep['pureVersionChanges'])==2
assert sorted(prep['functionalChanges']+prep['pureVersionChanges'])==changed
for n in prep['pureVersionChanges']:
 before=(prior/n).read_bytes();after=(src/n).read_bytes()
 a,z=(b'CINEGENIUS_TESTFLIGHT_BUILD = 20\n',b'CINEGENIUS_TESTFLIGHT_BUILD = 21\n') if n.endswith('.xcconfig') else (b'"buildNumber": "20"',b'"buildNumber": "21"')
 assert before.count(a)==1 and before.replace(a,z)==after
uiPath=task/'ui-checkpoint.safe.json';assert hf(uiPath)==prep['UICheckpointSHA256']
assert load(uiPath)['status']=='ACTUAL_COMPONENT_UI_PARTIAL'
metadata=load(src/'mobile/ios/testflight-metadata.json');bundle=metadata['bundleIdentifier'];team=metadata['teamID'];assert metadata['buildNumber']=='21'
assert bundle=='co.cinegenius.app.preview' and team=='CQY788C732'
runner=task/'archive21.py';knownBindingHash='181103f810392a4f94a6cace4311407988941c1e36bba4b7f8d40232ed43dbaa'
record={'status':'NATIVE21_SOURCE_VERIFIED','atUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'inputCount':481,'sourceMapSHA256':hf(targetMapPath),'baseNative20MapSHA256':hf(basePath),'sourcePreparationSHA256':hf(prepPath),'functionalChanges':prep['functionalChanges'],'pureVersionChanges':prep['pureVersionChanges'],'UICheckpointSHA256':hf(uiPath),'installation':False,'deviceCommandsExecuted':False,'compilerExecutedByVerifier':False,'verifierSHA256':hf(Path(__file__)),'verifierOrigin':'Separate Root read-only adaptation of the prior independent-agent Native19/20 verifier; not a new agent review.','GUIAccepted':False,'physicalDeviceAccepted':False}
if args.phase=='archive':
    arPath=task/'archive21.safe.json';archiveReceiptHash=hf(arPath);ar=load(arPath)
    assert ar['status']=='SIGNED_NATIVE21_ARCHIVE_VERIFIED_NOT_INSTALLED' and ar['exitCode']==0 and ar['sourceUnchanged']
    assert ar['version']=='1.0' and ar['build']=='21' and ar['inputCount']==481 and ar['onlyVersionDeltaFromPassedSDK'] is False
    assert ar['sourcePreparationSHA256']==hf(prepPath) and ar['sourceMapSHA256']==hf(targetMapPath) and ar['runnerSHA256']==hf(runner)
    assert all(ar[k] is False for k in ['installation','export','upload','device','serverActivation'])
    archive=external/'signed-archive-21/CineGenius-21.xcarchive';app=archive/'Products/Applications/App.app'
    assert ar['archive']==str(archive) and ar['app']==str(app) and prep['archive']==str(archive)
    pinPath=task/'bundle-pin.safe.json';pin=load(pinPath);assert hf(pinPath)==ar['bundlePinSHA256'] and pin['app']==str(app)
    actualBundle=mapping(app);assert actualBundle==pin['files']
    info=plistlib.loads((app/'Info.plist').read_bytes());executable=info['CFBundleExecutable'];assert Path(executable).name==executable
    assert (info['CFBundleIdentifier'],info['CFBundleShortVersionString'],str(info['CFBundleVersion']))==(bundle,'1.0','21')
    assert info.get('ITSAppUsesNonExemptEncryption') is False and 'NSFaceIDUsageDescription' not in info and set(info['UIDeviceFamily'])=={1,2}
    assert hf(app/executable)==ar['binarySHA256']==pin['binarySHA256']
    assert not any('genie-test-config' in n.lower() for n in actualBundle)
    for loc in ['de','en','es','it','cs','hu','nl','nl-BE','sv']:
        assert hf(app/'public/native-room-scanner'/f'{loc}.json')==hf(src/'mobile/ios/App/App/public/native-room-scanner'/f'{loc}.json')
    for name in ['native-community-appearance.js','native-community-motion.js','native-system-appearance.js']:
        assert hf(app/'public'/name)==hf(src/'mobile/ios/App/App/public'/name)
    log=archive.parent/'archive.log';assert hf(log)==ar['logSHA256'] and '** ARCHIVE SUCCEEDED **' in log.read_text(errors='replace')
    # Read-only cryptographic/profile verification, only reached after successful Root archive receipt.
    def run(command):
        x=subprocess.run(command,capture_output=True,timeout=90);require(x.returncode==0,'Read-only signature/profile command failed');return x
    run(['codesign','--verify','--deep','--strict',str(app)])
    sig=run(['codesign','-dv','--verbose=4',str(app)])
    assert b'Authority=Apple Development:' in sig.stderr and ('TeamIdentifier='+team).encode() in sig.stderr
    ent=run(['codesign','-d','--entitlements',':-',str(app)]);rights=plistlib.loads(ent.stdout)
    wanted={'application-identifier':team+'.'+bundle,'com.apple.developer.team-identifier':team,'get-task-allow':True};assert rights==wanted
    profilePath=app/'embedded.mobileprovision';profile=plistlib.loads(run(['security','cms','-D','-i',str(profilePath)]).stdout)
    binding=Path('/Users/markusmueller/Library/Application Support/CineGeniusPhoneUpdates/Bindings/20261124T140626436197Z-known-iphone-2218.private.json');assert hf(binding)==knownBindingHash
    identity=load(binding);assert identity['udid'] in profile['ProvisionedDevices'] and profile['TeamIdentifier']==[team]
    # codesign(1): prefix0 is the public DER leaf signing certificate.
    # Extraction writes only into a private temporary evidence directory, never the app.
    with tempfile.TemporaryDirectory(prefix='public-cert-proof-',dir=out) as temp:
        prefix=Path(temp)/'signing-chain-'
        run(['codesign','-d','--extract-certificates='+str(prefix),str(app)])
        leaf=Path(str(prefix)+'0').read_bytes()
        certificates=profile.get('DeveloperCertificates')
        assert leaf and isinstance(certificates,list) and leaf in certificates
        leafCertificateSHA256=h(leaf)
    expiration=profile['ExpirationDate'].replace(tzinfo=datetime.timezone.utc);assert expiration>datetime.datetime.now(datetime.timezone.utc)
    assert all(profile['Entitlements'].get(k)==v for k,v in wanted.items())
    pbPath=task/'profile-binding.safe.json';pb=load(pbPath);assert hf(pbPath)==ar['profileBindingSHA256']
    assert pb['profileSHA256']==hf(profilePath)==pin['embeddedProfileSHA256'] and pb['knownPhoneBindingSHA256']==knownBindingHash and pb['knownPhoneProvisioned'] and pb['developmentProfile'] and pb['exactDevelopmentEntitlements']
    assert pb['installation'] is False and pb['deviceContactDuringSigning'] is False
    # Recheck sources and artifact files after all read-only checks.
    assert mapping(src)==targetMap and mapping(app)==actualBundle and hf(arPath)==archiveReceiptHash
    record.update(status='SEPARATE_NATIVE21_SIGNED_ARCHIVE_VERIFIED_NOT_INSTALLED',archiveReceiptSHA256=hf(arPath),bundlePinSHA256=hf(pinPath),profileBindingSHA256=hf(pbPath),archiveLogSHA256=hf(log),archive=str(archive),app=str(app),binarySHA256=ar['binarySHA256'],bundleFileCount=len(actualBundle),signatureVerifiedIndependently=True,exactDevelopmentEntitlementsVerifiedIndependently=True,knownPhoneProvisionedVerifiedIndependently=True,profileExpirationUTC=expiration.isoformat(),opaqueProfileSHA256=hf(profilePath),leafSigningCertificateSHA256=leafCertificateSHA256,leafSigningCertificateContainedInProfileDeveloperCertificates=True,knownBindingSHA256=knownBindingHash,bundledNativeLocalesVerified=9,communityChromeResourcesVerified=3,readOnlySignatureProfileCommandsExecuted=True,uiStatus='Open; no physical UI/CUA observation by this verifier.')
record['receiptWritesOnlyUnder']=str(out)
record['certificateExtractionWritesOnlyPrivateTemporaryEvidence']=args.phase=='archive'
receipt=out/(args.phase+'-receipt.safe.json');receipt.write_text(json.dumps(record,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
print(json.dumps({'status':record['status'],'receipt':str(receipt),'receiptSHA256':hf(receipt),'inputCount':481,'unchangedVsNative20':475,'installation':False,'upload':False},indent=2))
