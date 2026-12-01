"""Independent read-only source/archive verifier; only writes its own safe receipt.
Run --phase source after prepare19; --phase archive only after Root archive19 succeeds.
No compiler, install, launch, upload, keychain export or device commands exist here.
"""
from pathlib import Path
import argparse,datetime,hashlib,json,os,plistlib,re,subprocess,tempfile
if not __debug__:
    raise RuntimeError('Optimized Python cannot validate a signed artifact')
p=argparse.ArgumentParser();p.add_argument('--phase',required=True,choices=['source','archive']);args=p.parse_args()
task=Path(__file__).resolve().parent.parent;out=Path(__file__).resolve().parent
expectedTask=Path('/Users/markusmueller/Documents/Codex/2026-11-13/cinegenius-mac-app-setup/work/native19-preparation-20261201')
assert task==expectedTask
hub=Path('/Users/markusmueller/Library/Developer/CineGeniusDeviceHub');dispo=hub/'20261201-dispo-local';external=hub/'20261201-native19-preparation';src=external/'source';base=dispo/'sdk-r2/source'
h=lambda b:hashlib.sha256(b).hexdigest();hf=lambda x:h(x.read_bytes());load=lambda x:json.loads(x.read_bytes())
def require(test,message):
    if not test:raise RuntimeError(message)
def mapping(root):
    result={}
    for f in sorted(root.rglob('*')):
        require(not f.is_symlink(),'Source/archive symlink is not permitted')
        if f.is_file():
            require(f.stat().st_nlink==1,'Source/archive hardlink is not permitted')
            result[str(f.relative_to(root))]=hf(f)
    return result
baseMapPath=dispo/'evidence/sdk-r2-input-manifest.safe.json';baseResultPath=dispo/'evidence/sdk-r2-result.safe.json'
assert hf(baseMapPath)=='82e6beb385f58c13af69fe4d3c98de2b29b5914db0cfe8cd13973cc6e1f983ed'
assert hf(baseResultPath)=='e201413d3bf3a4d267dee9408e4ce067025ef51948d9d54d181c3007183d012e'
baseMap=load(baseMapPath);sdk=load(baseResultPath)
assert len(baseMap)==481 and sdk['inputCount']==481 and sdk['exitCode']==0 and sdk['inputsUnchanged'] and sdk['buildSucceeded']
assert mapping(base)==baseMap
prepPath=task/'source-preparation.safe.json';prep=load(prepPath);targetMapPath=task/'source-manifest.safe.json';targetMap=load(targetMapPath)
assert hf(task/'base-manifest.safe.json')==hf(baseMapPath)
assert hf(targetMapPath)==prep['sourceMapSHA256']=='9e9e8e46775d5c298294622b54dcaaff2a664c4245b7eda4d3f2fea17b84c497'
assert prep['status']=='NATIVE19_SOURCE_PREPARED_ONLY_TWO_VERSION_DELTAS' and prep['sourceRoot']==str(src) and prep['inputCount']==481
assert prep['version']=='1.0' and prep['build']=='19' and prep['unchangedVsSDK']==479
assert prep['sdkResultSHA256']==hf(baseResultPath) and prep['sdkSourceManifestSHA256']==hf(baseMapPath)
assert all(prep[k] is False for k in ['installation','upload','serverActivation'])
assert set(targetMap)==set(baseMap) and mapping(src)==targetMap
changed=sorted(k for k in baseMap if baseMap[k]!=targetMap[k]);assert changed==prep['onlyChangedPathsVsSDK']==['mobile/ios/TestFlight.xcconfig','mobile/ios/testflight-metadata.json']
for n in changed:
    before=(base/n).read_bytes();after=(src/n).read_bytes()
    a,z=(b'CINEGENIUS_TESTFLIGHT_BUILD = 18\n',b'CINEGENIUS_TESTFLIGHT_BUILD = 19\n') if n.endswith('.xcconfig') else (b'"buildNumber": "18"',b'"buildNumber": "19"')
    assert before.count(a)==1 and before.replace(a,z)==after
assert all((base/n).read_bytes()==(src/n).read_bytes() for n in baseMap if n not in changed)
metadata=load(src/'mobile/ios/testflight-metadata.json');assert metadata['buildNumber']=='19' and metadata['marketingVersion']=='1.0'
assert metadata['bundleIdentifier']=='co.cinegenius.app.preview';team=metadata['teamID'];bundle=metadata['bundleIdentifier']
assert isinstance(team,str) and re.fullmatch(r'[A-Z0-9]{10}',team)
# Root runner checks are inspected as source, never executed by this verifier.
runner=task/'archive19.py';prepare=task/'prepare19.py';runnerText=runner.read_text()
assert 'if not __debug__' in runnerText and 'if not __debug__' in prepare.read_text()
knownBindingHash='181103f810392a4f94a6cace4311407988941c1e36bba4b7f8d40232ed43dbaa'
assert knownBindingHash in runnerText and runnerText.index(knownBindingHash)<runnerText.index('ident = json.loads(binding.read_text())')
assert all(x not in runnerText for x in ["'devicectl'",'"devicectl"',"'install'",'"install"',"'altool'",'"altool"',"'notarytool'",'"notarytool"'])
# Historical maps are context only, never an alternate apply/build base.
w=task.parent;context={}
for label,rel,count in [('Native17','native17-continuity-simple-20261130',465),('Native18','native18-shotmaker-20261130',480)]:
    mp=w/rel/'source-manifest.safe.json';mm=load(mp);assert len(mm)==count
    expectedHistoricalHash={'Native17':'160c766e682478c2521fc42a45188b6d9fae67cb7760277d66778f27bfc71757','Native18':'41ccdb4b61d46c486d074eb56eed087978b416c5de6f79a34ce2b2296e47b8dd'}[label]
    assert hf(mp)==expectedHistoricalHash
    context[label]={'mapPath':str(mp),'mapSHA256':hf(mp),'inputCount':count,'pathsAddedToCurrent':sorted(set(targetMap)-set(mm)),'pathsAbsentFromCurrent':sorted(set(mm)-set(targetMap)),'sameHashesOnSharedPaths':sum(targetMap[n]==mm[n] for n in set(mm)&set(targetMap)),'scope':'Named historical map comparison only; not a reconstruction or rehash of its previous source tree.'}
assert hf(dispo/'source-handoff/manifest.safe.json')=='26eb1585779d60a7f96d6403f83e288f3824f56dfd20608fd2d96b3846988419'
record={'schemaVersion':1,'phase':args.phase,'atUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'status':'INDEPENDENT_NATIVE19_SOURCE_PREPARATION_VERIFIED_NOT_INSTALLED','sourceRoot':str(src),'inputCount':481,'baseSDKMapSHA256':hf(baseMapPath),'baseSDKResultSHA256':hf(baseResultPath),'sourceMapSHA256':hf(targetMapPath),'sourcePreparationSHA256':hf(prepPath),'changedPaths':changed,'sameInputs':479,'onlyTwoExactVersionLiteralChanges':True,'sourceAndBaseActualMapsMatch':True,'scriptHashes':{'prepare19.py':hf(prepare),'archive19.py':hf(runner)},'historicalMapContext':context,'source481PackageManifestSHA256':hf(dispo/'source-handoff/manifest.safe.json'),'sourceUIBoundary':prep.get('dispoGUI'),'smartClassicIncluded':prep.get('smartClassicIncluded'),'signingExecutedByVerifier':False,'compilerExecutedByVerifier':False,'deviceCommandsExecuted':False,'installation':False,'launch':False,'upload':False,'serverActivation':False,'profileOrKeychainContentsPrinted':False,'privateIdentifiersPrinted':False,'UIAcceptanceClaimed':False,'verifierSHA256':hf(Path(__file__))}
if args.phase=='archive':
    arPath=task/'archive19.safe.json';archiveReceiptHash=hf(arPath);ar=load(arPath)
    assert ar['status']=='SIGNED_NATIVE19_ARCHIVE_VERIFIED_NOT_INSTALLED' and ar['exitCode']==0 and ar['sourceUnchanged']
    assert ar['version']=='1.0' and ar['build']=='19' and ar['inputCount']==481 and ar['onlyVersionDeltaFromPassedSDK']
    assert ar['sourcePreparationSHA256']==hf(prepPath) and ar['sourceMapSHA256']==hf(targetMapPath) and ar['runnerSHA256']==hf(runner)
    assert all(ar[k] is False for k in ['installation','export','upload','device','serverActivation'])
    archive=external/'signed-archive-19/CineGenius-19.xcarchive';app=archive/'Products/Applications/App.app'
    assert ar['archive']==str(archive) and ar['app']==str(app) and prep['archive']==str(archive)
    pinPath=task/'bundle-pin.safe.json';pin=load(pinPath);assert hf(pinPath)==ar['bundlePinSHA256'] and pin['app']==str(app)
    actualBundle=mapping(app);assert actualBundle==pin['files']
    info=plistlib.loads((app/'Info.plist').read_bytes());executable=info['CFBundleExecutable'];assert Path(executable).name==executable
    assert (info['CFBundleIdentifier'],info['CFBundleShortVersionString'],str(info['CFBundleVersion']))==(bundle,'1.0','19')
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
    record.update(status='INDEPENDENT_NATIVE19_SIGNED_ARCHIVE_VERIFIED_NOT_INSTALLED',archiveReceiptSHA256=hf(arPath),bundlePinSHA256=hf(pinPath),profileBindingSHA256=hf(pbPath),archiveLogSHA256=hf(log),archive=str(archive),app=str(app),binarySHA256=ar['binarySHA256'],bundleFileCount=len(actualBundle),signatureVerifiedIndependently=True,exactDevelopmentEntitlementsVerifiedIndependently=True,knownPhoneProvisionedVerifiedIndependently=True,profileExpirationUTC=expiration.isoformat(),opaqueProfileSHA256=hf(profilePath),leafSigningCertificateSHA256=leafCertificateSHA256,leafSigningCertificateContainedInProfileDeveloperCertificates=True,knownBindingSHA256=knownBindingHash,bundledNativeLocalesVerified=9,communityChromeResourcesVerified=3,readOnlySignatureProfileCommandsExecuted=True,uiStatus='Open; no physical UI/CUA observation by this verifier.')
record['receiptWritesOnlyUnder']=str(out)
record['certificateExtractionWritesOnlyPrivateTemporaryEvidence']=args.phase=='archive'
receipt=out/(args.phase+'-receipt.safe.json');receipt.write_text(json.dumps(record,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
print(json.dumps({'status':record['status'],'receipt':str(receipt),'receiptSHA256':hf(receipt),'inputCount':481,'sameVsSDK':479,'installation':False,'upload':False},indent=2))
