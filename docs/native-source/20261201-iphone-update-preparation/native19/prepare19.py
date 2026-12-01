from pathlib import Path
import datetime, fcntl, hashlib, json, os, plistlib, shutil, subprocess

if not __debug__:
    raise SystemExit('Python optimization is forbidden for this verifier')
os.umask(0o077)
task = Path(__file__).resolve().parent
hub = Path('/Users/markusmueller/Library/Developer/CineGeniusDeviceHub')
base = hub / '20261201-dispo-local/sdk-r2/source'
evidence = hub / '20261201-dispo-local/evidence'
target = hub / '20261201-native19-preparation'
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
dump = lambda p, d: p.write_text(json.dumps(d, ensure_ascii=False, indent=2, sort_keys=True) + '\n')
def mapping(root):
    result = {}
    for p in sorted(root.rglob('*')):
        assert not p.is_symlink(), p
        if p.is_file():
            assert p.stat().st_nlink == 1, p
            result[str(p.relative_to(root))] = sha(p)
    return result

assert sha(evidence / 'sdk-r2-input-manifest.safe.json') == '82e6beb385f58c13af69fe4d3c98de2b29b5914db0cfe8cd13973cc6e1f983ed'
assert sha(evidence / 'sdk-r2-result.safe.json') == 'e201413d3bf3a4d267dee9408e4ce067025ef51948d9d54d181c3007183d012e'
expected = json.loads((evidence / 'sdk-r2-input-manifest.safe.json').read_text())
assert len(expected) == 481 and mapping(base) == expected
passed = json.loads((evidence / 'sdk-r2-result.safe.json').read_text())
assert passed['exitCode'] == 0 and passed['inputsUnchanged'] and passed['buildSucceeded']
lock = Path('/Users/markusmueller/Library/Application Support/CineGeniusPhoneUpdates/native-build-install.lock')
lock.parent.mkdir(parents=True, exist_ok=True)
handle = lock.open('a')
fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
assert subprocess.run(['pgrep', '-x', 'xcodebuild'], capture_output=True).returncode == 1
assert not target.exists()
target.mkdir(mode=0o700)
source = target / 'source'
shutil.copytree(base, source, copy_function=shutil.copyfile)
assert mapping(source) == expected
relconfig = 'mobile/ios/TestFlight.xcconfig'
relmeta = 'mobile/ios/testflight-metadata.json'
p = source / relconfig
b = p.read_bytes()
assert b.count(b'CINEGENIUS_TESTFLIGHT_BUILD = 18\n') == 1
p.write_bytes(b.replace(b'CINEGENIUS_TESTFLIGHT_BUILD = 18\n', b'CINEGENIUS_TESTFLIGHT_BUILD = 19\n'))
p = source / relmeta
b = p.read_bytes()
assert b.count(b'"buildNumber": "18"') == 1
p.write_bytes(b.replace(b'"buildNumber": "18"', b'"buildNumber": "19"'))
final = mapping(source)
delta = {p: {'base': expected[p], 'target': final[p]} for p in final if final[p] != expected[p]}
assert sorted(delta) == sorted([relconfig, relmeta]) and len(final) == 481
dump(task / 'source-manifest.safe.json', final)
dump(task / 'base-manifest.safe.json', expected)
archive = target / 'signed-archive-19/CineGenius-19.xcarchive'
dump(task / 'source-preparation.safe.json', {
    'status': 'NATIVE19_SOURCE_PREPARED_ONLY_TWO_VERSION_DELTAS',
    'createdAtUTC': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    'version': '1.0', 'build': '19', 'sourceRoot': str(source), 'archive': str(archive),
    'sourceMapSHA256': sha(task / 'source-manifest.safe.json'), 'inputCount': len(final),
    'unchangedVsSDK': 479, 'onlyChangedPathsVsSDK': sorted(delta), 'versionDelta': delta,
    'sdkResultPath': str(evidence / 'sdk-r2-result.safe.json'),
    'sdkResultSHA256': sha(evidence / 'sdk-r2-result.safe.json'),
    'sdkSourceManifestSHA256': sha(evidence / 'sdk-r2-input-manifest.safe.json'),
    'humanPreparationMessages': ['01a23173-9c03-7763-96df-f42ce3218870', '01a23173-a7d5-7462-a26d-e7805b0b7dc4'],
    'installation': False, 'upload': False, 'serverActivation': False,
    'dispoGUI': 'OPEN_CUA_cgWindowNotFound_AND_SYNTHETIC_REGISTRY_SAVE_fence.unsafePath',
    'smartClassicIncluded': False
})
print(json.dumps({'prepared': True, 'sourceRoot': str(source), 'files': len(final), 'versionOnlyChanges': sorted(delta)}))
