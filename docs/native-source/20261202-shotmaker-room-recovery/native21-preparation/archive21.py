from pathlib import Path
import datetime, fcntl, hashlib, json, os, plistlib, subprocess, sys

if not __debug__:
    raise SystemExit('Python optimization is forbidden for this verifier')
assert sys.argv[1:] == ['--execute']
os.umask(0o077)
task = Path(__file__).resolve().parent
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
dump = lambda p, d: p.write_text(json.dumps(d, ensure_ascii=False, indent=2, sort_keys=True) + '\n')
prep = task / 'source-preparation.safe.json'
frozen = json.loads(prep.read_text())
src = Path(frozen['sourceRoot'])
expected = json.loads((task / 'source-manifest.safe.json').read_text())
assert sha(task / 'source-manifest.safe.json') == frozen['sourceMapSHA256'] and len(expected) == 481
assert len(frozen['functionalChanges']) == 4 and len(frozen['pureVersionChanges']) == 2
assert sorted(frozen['functionalChanges'] + frozen['pureVersionChanges']) == frozen['onlyChangedPathsVsNative20']
assert sha(task / 'ui-checkpoint.safe.json') == frozen['UICheckpointSHA256']
assert json.loads((task / 'ui-checkpoint.safe.json').read_text())['status'] == 'ACTUAL_COMPONENT_UI_PARTIAL'
def verify_source():
    actual = {}
    for p in src.rglob('*'):
        assert not p.is_symlink(), p
        if p.is_file():
            assert p.stat().st_nlink == 1, p
            actual[str(p.relative_to(src))] = sha(p)
    assert actual == expected
verify_source()

prior_pin_path = task.parent / 'native20-project-create-20261201/bundle-pin.safe.json'
assert sha(prior_pin_path) == '5299e48d230f9d517283eb68875fac8a3ba882a4a83bbfe1475bcd8129b81cee'
prior_pin = json.loads(prior_pin_path.read_text())
def verify_prior_archive():
    prior_app = Path(prior_pin['app'])
    assert {str(p.relative_to(prior_app)):sha(p) for p in prior_app.rglob('*') if p.is_file()} == prior_pin['files']
verify_prior_archive()

lock = Path('/Users/markusmueller/Library/Application Support/CineGeniusPhoneUpdates/native-build-install.lock')
handle = lock.open('a')
fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
assert subprocess.run(['pgrep', '-x', 'xcodebuild'], capture_output=True).returncode == 1, 'Other compiler active'
out = Path(frozen['archive']).parent
out.mkdir(mode=0o700)
archive = Path(frozen['archive'])
assert not archive.exists()
packages = '/Users/markusmueller/Library/Developer/CineGeniusDeviceHub/20261124-shared-chrome-2221/SourcePackages'
cmd = ['xcodebuild', '-project', str(src / 'mobile/ios/App/App.xcodeproj'), '-scheme', 'CineGenius TestFlight',
       '-configuration', 'TestFlight', '-destination', 'generic/platform=iOS', '-derivedDataPath', '/Users/markusmueller/Library/Developer/CineGeniusDeviceHub/20261201-native19-preparation/signed-archive-19/DerivedData',
       '-archivePath', str(archive), '-clonedSourcePackagesDirPath', packages, '-disableAutomaticPackageResolution',
       '-onlyUsePackageVersionsFromResolvedFile', '-skipPackageUpdates', '-jobs', '1']
r = {'startedAtUTC': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'version': '1.0', 'build': '21',
     'inputCount': 481, 'sourcePreparationSHA256': sha(prep), 'sourceMapSHA256': sha(task / 'source-manifest.safe.json'),
     'archive': str(archive), 'runnerSHA256': sha(Path(__file__)), 'onlyVersionDeltaFromPassedSDK': False, 'functionalChangesVsInstalled20': 4, 'versionChangesVsInstalled20': 2, 'UICheckpointSHA256': frozen['UICheckpointSHA256'], 'GUIAcceptance':False,
     'installation': False, 'export': False, 'upload': False, 'device': False, 'serverActivation': False}
dump(task / 'archive21-started.safe.json', r)
s = subprocess.run(cmd + ['-showBuildSettings', '-json'], capture_output=True, timeout=120)
(out / 'settings.private.json').write_bytes(s.stdout)
assert s.returncode == 0, s.stderr[-2000:]
settings = [row['buildSettings'] for row in json.loads(s.stdout) if row.get('target') == 'App']
assert len(settings) == 1
wanted_settings = {'DEVELOPMENT_TEAM': 'CQY788C732', 'PRODUCT_BUNDLE_IDENTIFIER': 'co.cinegenius.app.preview',
    'CURRENT_PROJECT_VERSION': '21', 'MARKETING_VERSION': '1.0', 'CODE_SIGN_IDENTITY': 'Apple Development',
    'SWIFT_OPTIMIZATION_LEVEL': '-O', 'SWIFT_COMPILATION_MODE': 'wholemodule'}
for k, v in wanted_settings.items():
    assert settings[0].get(k) == v, (k, settings[0].get(k))
assert settings[0]['SWIFT_ACTIVE_COMPILATION_CONDITIONS'].split() == ['CINEGENIUS_TESTFLIGHT', 'CINEGENIUS_WORKSPACE']
dump(task / 'build-settings.safe.json', {**wanted_settings,
    'SWIFT_ACTIVE_COMPILATION_CONDITIONS': settings[0]['SWIFT_ACTIVE_COMPILATION_CONDITIONS'],
    'settingsOutputSHA256': sha(out / 'settings.private.json')})
print('Native21 signed development archive started; no installation or device control.', flush=True)
with (out / 'archive.log').open('xb') as log:
    q = subprocess.run(cmd + ['archive'], stdout=log, stderr=subprocess.STDOUT, timeout=2400)
r.update(exitCode=q.returncode, endedAtUTC=datetime.datetime.now(datetime.timezone.utc).isoformat(), logSHA256=sha(out / 'archive.log'))
verify_source()
r['sourceUnchanged'] = True
verify_prior_archive()
r['priorNative20ArchiveUnchanged'] = True
dump(task / 'archive21-build-result.safe.json', r)
assert q.returncode == 0 and '** ARCHIVE SUCCEEDED **' in (out / 'archive.log').read_text(errors='replace')
app = archive / 'Products/Applications/App.app'
info = plistlib.loads((app / 'Info.plist').read_bytes())
assert (info['CFBundleIdentifier'], info['CFBundleShortVersionString'], str(info['CFBundleVersion'])) == ('co.cinegenius.app.preview', '1.0', '21')
assert info.get('ITSAppUsesNonExemptEncryption') is False and 'NSFaceIDUsageDescription' not in info and set(info['UIDeviceFamily']) == {1, 2}
v = subprocess.run(['codesign', '--verify', '--deep', '--strict', str(app)], capture_output=True)
assert v.returncode == 0
sig = subprocess.run(['codesign', '-dv', '--verbose=4', str(app)], capture_output=True)
assert sig.returncode == 0 and b'Authority=Apple Development:' in sig.stderr and b'TeamIdentifier=CQY788C732' in sig.stderr
ent = subprocess.run(['codesign', '-d', '--entitlements', ':-', str(app)], capture_output=True)
assert ent.returncode == 0
rights = plistlib.loads(ent.stdout)
wanted = {'application-identifier': 'CQY788C732.co.cinegenius.app.preview', 'com.apple.developer.team-identifier': 'CQY788C732', 'get-task-allow': True}
assert rights == wanted
profile_output = subprocess.run(['security', 'cms', '-D', '-i', str(app / 'embedded.mobileprovision')], capture_output=True)
assert profile_output.returncode == 0
profile = plistlib.loads(profile_output.stdout)
binding = Path('/Users/markusmueller/Library/Application Support/CineGeniusPhoneUpdates/Bindings/20261124T140626436197Z-known-iphone-2218.private.json')
assert sha(binding) == '181103f810392a4f94a6cace4311407988941c1e36bba4b7f8d40232ed43dbaa'
ident = json.loads(binding.read_text())
assert ident['udid'] in profile['ProvisionedDevices'] and profile['TeamIdentifier'] == ['CQY788C732']
assert profile['ExpirationDate'].replace(tzinfo=datetime.timezone.utc) > datetime.datetime.now(datetime.timezone.utc)
assert all(profile['Entitlements'].get(k) == v for k, v in wanted.items())
entries = {}
for p in app.rglob('*'):
    assert not p.is_symlink(), p
    if p.is_file():
        entries[str(p.relative_to(app))] = sha(p)
assert not any('genie-test-config' in n.lower() for n in entries)
locales = ['de', 'en', 'es', 'it', 'cs', 'hu', 'nl', 'nl-BE', 'sv']
for lang in locales:
    assert sha(app / 'public/native-room-scanner' / f'{lang}.json') == sha(src / 'mobile/ios/App/App/public/native-room-scanner' / f'{lang}.json')
for name in ['native-community-appearance.js', 'native-community-motion.js', 'native-system-appearance.js']:
    assert sha(app / 'public' / name) == sha(src / 'mobile/ios/App/App/public' / name)
dump(task / 'bundle-pin.safe.json', {'app': str(app), 'files': entries,
    'binarySHA256': sha(app / info['CFBundleExecutable']), 'embeddedProfileSHA256': sha(app / 'embedded.mobileprovision')})
dump(task / 'profile-binding.safe.json', {'profileSHA256': sha(app / 'embedded.mobileprovision'),
    'knownPhoneBindingSHA256': sha(binding), 'knownPhoneProvisioned': True,
    'expirationUTC': profile['ExpirationDate'].replace(tzinfo=datetime.timezone.utc).isoformat(),
    'developmentProfile': True, 'exactDevelopmentEntitlements': True,
    'installation': False, 'deviceContactDuringSigning': False})
r.update(status='SIGNED_NATIVE21_ARCHIVE_VERIFIED_NOT_INSTALLED', app=str(app), binarySHA256=sha(app / info['CFBundleExecutable']),
    signatureVerified=True, knownPhoneProvisioned=True, exactDevelopmentEntitlements=True,
    bundlePinSHA256=sha(task / 'bundle-pin.safe.json'), profileBindingSHA256=sha(task / 'profile-binding.safe.json'), bundledCatalogsVerified=9)
dump(task / 'archive21.safe.json', r)
print(json.dumps(r, indent=2), flush=True)
