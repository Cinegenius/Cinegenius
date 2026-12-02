from pathlib import Path
import ast,datetime,hashlib,json,shutil
r=Path(__file__).resolve().parent;hub=Path('/Users/markusmueller/Library/Developer/CineGeniusDeviceHub');ev=hub/'20261202-shotmaker-room-fix/evidence';ui=hub/'20261202-dispo-compact-ui-r1';h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();dump=lambda p,b:p.write_text(json.dumps(b,indent=2,ensure_ascii=False,sort_keys=True)+'\n')
assert not (r/'readiness.safe.json').exists()
a=json.loads((r/'archive21.safe.json').read_bytes());v=json.loads((r/'artifact-review/archive-receipt.safe.json').read_bytes());assert a['exitCode']==0 and a['signatureVerified'] and a['sourceUnchanged'] and v['leafSigningCertificateContainedInProfileDeveloperCertificates']
for n in ['install21.py','launch21.py','archive21.py','artifact-review/verify21.py']:ast.parse((r/n).read_text())
assert (r/'preparation-only.safe.json').exists() and not (r/'human-ready.safe.json').exists()
extra=r/'supplementary-evidence';extra.mkdir()
for name,p in {
 'dispo-ui-inputs.safe.json':ui/'inputs.safe.json','dispo-ui-build.safe.json':ui/'build-evidence-current/result.safe.json',
 'dispo-ui-HarnessApp.swift':ui/'HarnessApp.swift','dispo-ui-SyntheticFixture.swift':ui/'SyntheticFixture.swift',
 'dispo-ui-project.pbxproj':ui/'DispoLocalHarness.xcodeproj/project.pbxproj',
 'dispo-product-clone.safe.json':ev/'dispo-compact-product-clone.safe.json',
 'dispo-cua-limit.safe.json':ev/'dispo-compact-cua-limit.safe.json',
 'shotmaker-r3-ui-inputs.safe.json':hub/'20261201-shotmaker-simple-ui-r2-roomfix-20261202-r3/inputs.safe.json',
 'shotmaker-r3-ui-build.safe.json':hub/'20261201-shotmaker-simple-ui-r2-roomfix-20261202-r3/build-evidence/result.safe.json',
 'lifecycle-before.safe.json':ev/'lifecycle-before.safe.json',
 'r3-process-state.safe.json':ev/'r3-process-state.safe.json',
}.items():
 assert p.is_file(),p;(extra/name).write_bytes(p.read_bytes())
uiResult=json.loads((extra/'dispo-ui-build.safe.json').read_bytes());assert uiResult['exitCode']==0 and uiResult['inputsUnchanged']
post={'atUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'kind':'NATIVE21_POST_BUILD_GUI_LIMIT_ADDON','native21SourceMapSHA256':h(r/'source-manifest.safe.json'),'functionalSourceReviewManifestSHA256':'90d1f49d5fb7e150ad62b9e28c0b11ca64cf3a2c54bb3b867a2d65c63e9b5737','shotmakerActualComponentObserved':['room choice continued to first shot','camera A placed','description entry continued across autosave interval with focus retained','camera B added to same shot and separately placed'],'shotmakerCloseReopenObserved':False,'shotmakerDragObserved':False,'dispoCompactActualComponentBuildPassed':True,'dispoCompactGUIObserved':False,'CUAFailure':'cgWindowNotFound','bundleLookupFallback':'ambiguous original product and byte-identical clone; not bypassed','physicalDeviceObserved':False,'deviceCommandsFor21':False,'currentInstalledBuildAsLastVerified':'20','testBoundaries':['Synthetic identities, documents, own fixture stores, offline provider boundaries; actual bound components/controller/Core.','Shotmaker UIKit own root-window identity is declared test boundary; production uses unchanged modal host identity.','Dispo original WindowGroup scaffold is not proof of UIKit Shotmaker lifecycle.','Read-only process sample is not a persistence/drag/reopen proof.']}
dump(r/'post-build-gui-limit.safe.json',post)
refs={}
for p in sorted(r.rglob('*')):
 if p.is_file() and p.name not in ['readiness.safe.json'] and 'safe-server-handoff' not in p.parts:
  refs[str(p.relative_to(r))]={'sha256':h(p),'bytes':p.stat().st_size}
ready={'status':'SIGNED_NATIVE21_SHOTMAKER_DISPO_TEST_CANDIDATE_READY_GUI_LIMITED_NOT_INSTALLED','atUTC':post['atUTC'],'version':'1.0','build':'21','sourceInputCount':481,'functionalDeltaFiles':4,'versionDeltaFiles':2,'unchangedVsNative20':475,'sourceMapSHA256':a['sourceMapSHA256'],'archive':a['archive'],'app':a['app'],'binarySHA256':a['binarySHA256'],'fullSignedIPhoneSDKArchivePassed':True,'sourceInputsUnchangedDuringBuild':True,'signatureProfileAndLeafRecheckPassed':True,'signatureVerifierOrigin':v['verifierOrigin'],'knownPhoneProvisioned':True,'developmentBuild':True,'sourceReviewReportedNoBlockingR2Findings':True,'sourceReviewIsNotGUIAcceptance':True,'actualGUIActionsObserved':post['shotmakerActualComponentObserved'],'UIAndPhysicalAcceptanceComplete':False,'remainingChecks':['Shotmaker close/reopen persistence and drag GUI','Dispo compact full GUI','Physical iPhone shotmaker and Dispo behavior'],'lastObservedInstalledBuild':'20','noNewDeviceQueryFor21':True,'installation':False,'preparedInstallAndLaunchRemainBlocked':True,'requiresFresh21DirectInstallationAndSavedUnlockedHomeConfirmation':True,'backupModeForLaterAuthorizedInstall':'fresh_seven_folders','strictBeforeFirstAgentLaunchByteComparison':True,'uninstallOrReset':False,'webDBFlagsProviderTestFlightOrStoreAction':False,'cacheReuse':{'phone':str(hub/'20261201-native19-preparation/signed-archive-19/DerivedData'),'dispoUI':str(hub/'20261201-dispo-local-ui-r3/DerivedData'),'deletedSourcesArchivesTestsOrReleaseArtifacts':False},'references':refs}
dump(r/'readiness.safe.json',ready)
out=r/'safe-server-handoff';out.mkdir()
for p in sorted(r.rglob('*')):
 if p.is_file() and not p.is_relative_to(out):
  q=out/p.relative_to(r);q.parent.mkdir(parents=True,exist_ok=True);q.write_bytes(p.read_bytes())
files={str(p.relative_to(out)):{'sha256':h(p),'bytes':p.stat().st_size} for p in sorted(out.rglob('*')) if p.is_file()}
dump(out/'manifest.safe.json',{'version':1,'kind':'NATIVE21_SAFE_PREPARATION_NO_APP_BINARY_PROFILE_OR_USER_PAYLOAD','files':files})
print(json.dumps({'status':ready['status'],'readinessSHA256':h(r/'readiness.safe.json'),'payloads':len(files),'manifestSHA256':h(out/'manifest.safe.json'),'installation':False},indent=2))
