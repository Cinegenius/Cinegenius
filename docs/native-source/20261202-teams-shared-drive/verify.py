from pathlib import Path, PurePosixPath
import datetime
import difflib
import hashlib
import json
import re
import tarfile

ROOT = Path('/srv/cinegenius/handoffs/20261202-teams-shared-drive')
PACKET = ROOT / 'completion-r1'
R4 = ROOT / 'connected-source-review-r4'
REPO = Path('/home/cinegenius/.codex/worktrees/app-team-documents-20261202/20261118-profile-art')
OUT = Path(__file__).resolve().parent

def digest(data):
    return hashlib.sha256(data).hexdigest()

def read_json(path):
    return json.loads(path.read_bytes())

def safe(name):
    p = PurePosixPath(name)
    assert not p.is_absolute() and '..' not in p.parts
    return p

manifest = read_json(PACKET / 'manifest.safe.json')
assert digest((PACKET / 'manifest.safe.json').read_bytes()) == 'd1c3467952483fe61e103dd849100d576a4a61b4c1223d8723a63af073ff0dbd'
assert len(manifest) == 25
for name, entry in manifest.items():
    safe(name)
    data = (PACKET / name).read_bytes()
    assert len(data) == entry['bytes'] and digest(data) == entry['sha256'], name
assert {p.name for p in PACKET.iterdir()} == set(manifest) | {'manifest.safe.json'}

r4_manifest = read_json(R4 / 'manifest.safe.json')['files']
assert digest((R4 / 'manifest.safe.json').read_bytes()) == 'd978f0cdd2c1aae803ba7e36129465e047b228f175671667175e1e978bcb615c'
for name, entry in r4_manifest.items():
    data = (R4 / safe(name)).read_bytes()
    assert len(data) == entry['bytes'] and digest(data) == entry['sha256'], name

base = read_json(PACKET / 'native21-base-source-manifest.safe.json')
target = read_json(PACKET / 'target-source-manifest.safe.json')
assert base == read_json(R4 / 'base-source-manifest.safe.json')
assert target == read_json(R4 / 'target-source-manifest.safe.json')
assert len(base) == 481 and len(target) == 489
changed = {n for n, h in target.items() if base.get(n) != h}
assert len(changed) == 59 and len(target.keys() - base.keys()) == 8
assert not base.keys() - target.keys()
assert len([n for n in base if base[n] == target[n]]) == 430

# Reverse the complete final patch against the delivered whole target files.
# Match every old hash, then independently regenerate the exact patch bytes.
patch = (PACKET / 'native21-teams-shared-drive.patch').read_text()
lines = patch.splitlines(keepends=True)
assert '\\ No newline at end of file' not in patch
starts = [i for i, line in enumerate(lines) if line.startswith(('--- a/', '--- /dev/null'))]
starts.append(len(lines))
assert len(starts) - 1 == 59
regenerated = []
transitions = []
for first, last in zip(starts, starts[1:]):
    diff = lines[first:last]
    assert diff[1].startswith('+++ b/')
    name = diff[1][6:].rstrip('\n')
    safe(name)
    assert name in changed
    new = (R4 / 'source' / name).read_bytes()
    assert digest(new) == target[name]
    new_lines = new.decode().splitlines(keepends=True)
    old_lines, index, j = [], 0, 2
    while j < len(diff):
        match = re.fullmatch(r'@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@\n', diff[j])
        assert match, (name, diff[j])
        old_start, old_count = int(match[1]), int(match[2] or 1)
        new_start, new_count = int(match[3]), int(match[4] or 1)
        offset = new_start - 1 if new_count else new_start
        assert offset >= index
        old_lines.extend(new_lines[index:offset])
        assert len(old_lines) == (old_start - 1 if old_count else old_start)
        index, j, consumed, made = offset, j + 1, 0, 0
        while j < len(diff) and not diff[j].startswith('@@ '):
            kind, body = diff[j][0], diff[j][1:]
            assert kind in ' +-'
            if kind in ' +':
                assert new_lines[index] == body, (name, index)
                index += 1
                consumed += 1
            if kind in ' -':
                old_lines.append(body)
                made += 1
            j += 1
        assert consumed == new_count and made == old_count
    old_lines.extend(new_lines[index:])
    old = ''.join(old_lines).encode()
    assert (digest(old) == base[name]) if name in base else (old == b'')
    expected_header = 'a/' + name if name in base else '/dev/null'
    assert diff[0] == '--- ' + expected_header + '\n'
    rebuilt = ''.join(difflib.unified_diff(old_lines, new_lines, fromfile=expected_header, tofile='b/' + name, n=3))
    assert rebuilt == ''.join(diff), name
    regenerated.append(rebuilt)
    transitions.append({'path': name, 'baseSHA256': base.get(name), 'targetSHA256': target[name]})
assert {e['path'] for e in transitions} == changed
assert ''.join(regenerated) == patch
assert digest(patch.encode()) == 'a190bec7647813581cb2febf16a10097428d06e7a38af08f716fe4d6dac297b6'

completion = read_json(PACKET / 'completion.safe.json')
sdk = read_json(PACKET / 'sdk-r5-result.safe.json')
assert completion['SDK5'] == sdk
assert sdk['exitCode'] == 0 and sdk['inputCount'] == 489 and sdk['frozenInputsUnchanged'] is True
assert sdk['manifestSHA256'] == digest((PACKET / 'target-source-manifest.safe.json').read_bytes())
assert sdk['logSHA256'] == digest((PACKET / 'sdk-r5-build.log').read_bytes())
sdk_log = (PACKET / 'sdk-r5-build.log').read_text()
assert '** BUILD SUCCEEDED **' in sdk_log
assert 'CODE_SIGNING_ALLOWED=NO' in sdk['command'] and 'CODE_SIGNING_REQUIRED=NO' in sdk['command']
assert 'generic/platform=iOS' in sdk['command']

suites = {}
for label, count, full_count in [('core', 22, 17), ('wire', 23, 21), ('source-stage', 34, 30)]:
    inputs = read_json(PACKET / (label + '-inputs.safe.json'))
    r4_map_name = 'input-manifest.safe.json' if label == 'core' else 'inputs.safe.json'
    assert inputs == read_json(R4 / 'tests' / label / r4_map_name)
    assert len(inputs) == count
    member_names, product_matches = set(), []
    with tarfile.open(PACKET / (label + '-exact-inputs.tar.gz')) as archive:
        for member in archive.getmembers():
            safe(member.name)
            assert member.isfile() and member.name not in member_names and member.size <= 5_000_000
            member_names.add(member.name)
            data = archive.extractfile(member).read()
            assert digest(data) == inputs[member.name]
            r4_path = R4 / 'tests' / label
            if label == 'core':
                r4_path /= 'package'
            assert data == (r4_path / member.name).read_bytes()
            leaf = Path(member.name).name
            if label == 'wire' and re.match(r'\d+-', leaf):
                leaf = leaf.split('-', 1)[1]
            matches = [n for n, h in target.items() if Path(n).name == leaf and h == digest(data)]
            if matches:
                assert len(matches) == 1
                product_matches.append({'input': member.name, 'product': matches[0], 'sha256': digest(data)})
    assert member_names == set(inputs)
    assert len(product_matches) == full_count
    if label == 'core':
        receipts = [('core-result.safe.json', 'result.safe.json'), ('core-test.log', 'test.log')]
        execution = read_json(PACKET / 'core-result.safe.json')
        assert execution['exitCode'] == 0 and execution['inputsUnchanged']
        assert execution['inputManifestSHA256'] == digest((PACKET / 'core-inputs.safe.json').read_bytes())
        assert execution['logSHA256'] == digest((PACKET / 'core-test.log').read_bytes())
        assert 'Executed 34 tests, with 0 failures' in (PACKET / 'core-test.log').read_text()
    else:
        receipts = [(label + '-execution.safe.json', 'execution.safe.json'), (label + '-compile.log', 'compile.log'), (label + '-result.log', 'runtime.log')]
        execution = read_json(PACKET / (label + '-execution.safe.json'))
        assert execution['compileExit'] == 0 and execution['runExit'] == 0 and execution['inputsUnchanged']
        assert execution['manifestSHA256'] == digest((PACKET / (label + '-inputs.safe.json')).read_bytes())
    for packet_name, r4_name in receipts:
        assert (PACKET / packet_name).read_bytes() == (R4 / 'tests' / label / r4_name).read_bytes()
    suites[label] = {'inputs': count, 'wholeProductMatches': product_matches, 'exactR4InputsAndLogs': True}

products = read_json(Path('/srv/cinegenius/handoffs/20261202-team-editable-documents/build-inputs.safe.json'))
assert len(products) == 2119
for name, h in products.items():
    assert digest((REPO / safe(name)).read_bytes()) == h, name

report = {
    'verifiedAtUTC': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    'kind': 'NATIVE_TEAM_FILES_COMPLETION_PACKET_VERIFIED_DOCUMENTATION_ONLY',
    'completionManifestSHA256': digest((PACKET / 'manifest.safe.json').read_bytes()),
    'completionPayloadsVerified': len(manifest),
    'r4PayloadsVerified': len(r4_manifest),
    'targetManifestSHA256': sdk['manifestSHA256'],
    'sdkLogSHA256': sdk['logSHA256'],
    'sdkReportedExitCode': sdk['exitCode'],
    'sdkSeconds': (datetime.datetime.fromisoformat(sdk['endedAtUTC']) - datetime.datetime.fromisoformat(sdk['startedAtUTC'])).total_seconds(),
    'sdkResultExactlyMatchesCompletion': True,
    'sdkExecutionPlatform': 'Mac; no Apple compiler or signing execution on this Linux server',
    'baseMapInputs': len(base), 'targetMapInputs': len(target),
    'changedFileTransitionsIndependentlyReversedAndPatchRegenerated': transitions,
    'unchangedMapEntries': 430, 'newFiles': 8, 'removedFiles': 0,
    'wholeNativeCheckoutReconstructedOnServer': False,
    'tests': suites,
    'serverProductInputsUnchanged': len(products),
    'limits': ['Unsigned SDK build with version metadata21; no new installable package.', 'Current GUI, authenticated cloud transfer, real account/rights changes and physical device behavior remain unverified.', 'Prior R4 review and all original receipts retained without retrospective rewriting.', 'No native runtime patch applied, signing, device access, production writes, migrations, activation or release.']
}
(OUT / 'server-package-readback.safe.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
print(json.dumps({k:v for k,v in report.items() if k not in ['changedFileTransitionsIndependentlyReversedAndPatchRegenerated','tests']}, ensure_ascii=False, indent=2))
