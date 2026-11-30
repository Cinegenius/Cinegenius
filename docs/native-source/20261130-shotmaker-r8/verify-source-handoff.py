#!/usr/bin/env python3
"""Verify/reconstruct this exact source-only patch; no Git/compiler/network.
--base/--target/--check-apply are read-only. --apply writes an isolated exact base.
"""
from pathlib import Path,PurePosixPath
import argparse,hashlib,json,re,os,stat,tempfile
home=Path(__file__).resolve().parent
sha=lambda data:hashlib.sha256(data).hexdigest()
m=json.loads((home/'manifest.safe.json').read_text())
def load_map(key):
 info=m[key];raw=(home/info['manifest']).read_bytes();assert sha(raw)==info['manifestSHA256']
 value=json.loads(raw);assert len(value)==info['fileCount']
 assert len({s.casefold() for s in value})==len(value)
 for path,digest in value.items():
  p=PurePosixPath(path);assert not p.is_absolute() and '..' not in p.parts and '.' not in p.parts and '\\' not in path
  assert re.fullmatch('[a-f0-9]{64}',digest)
 return value
bm=load_map('base');tm=load_map('target')
patch=(home/m['patch']['file']).read_bytes();assert sha(patch)==m['patch']['sha256']
def check(root,expected):
 root=Path(root);assert root.is_dir() and root.resolve()==root, 'Use an absolute canonical source directory'
 actual={}
 for p in root.rglob('*'):
  assert not p.is_symlink(),str(p)
  if p.is_file():
   assert stat.S_ISREG(p.stat().st_mode)
   actual[p.relative_to(root).as_posix()]=sha(p.read_bytes())
 assert actual==expected, 'Exact source path/hash set differs'
 return root

def reconstruct(base):
 # Use LF boundaries only; Unicode text inside JSON remains untouched.
 lines=[part+b'\n' for part in patch.split(b'\n')[:-1]];i=0;results={}
 for row in sorted(m['delta'],key=lambda row:row['path']):
  key=row['path'];assert key not in results
  assert lines[i]==('diff --git a/'+key+' b/'+key+'\n').encode();i+=1
  assert lines[i]==('--- '+('a/'+key if key in bm else '/dev/null')+'\n').encode();i+=1
  assert lines[i]==('+++ '+('b/'+key if key in tm else '/dev/null')+'\n').encode();i+=1
  old=(base/key).read_bytes() if key in bm else b''
  assert (sha(old) if key in bm else None)==row['baseSHA256']
  oldLines=[part+b'\n' for part in old.split(b'\n')[:-1]];out=[];offset=0
  while i<len(lines) and lines[i].startswith(b'@@ '):
   h=re.fullmatch(rb'@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@[^\n]*\n',lines[i]);assert h,lines[i]
   start=int(h[1]);oldN=int(h[2]) if h[2] is not None else 1;newN=int(h[4]) if h[4] is not None else 1
   begin=start-1 if oldN else start
   assert begin>=offset and begin<=len(oldLines)
   out.extend(oldLines[offset:begin]);offset=begin;i+=1;seenOld=0;seenNew=0
   while i<len(lines) and not lines[i].startswith((b'@@ ',b'diff --git ')):
    line=lines[i];assert line[:1] in (b' ',b'-',b'+'),line
    op=line[:1];body=line[1:]
    if op in (b' ',b'-'):
     assert offset<len(oldLines) and oldLines[offset]==body, ('Patch context mismatch',key,offset)
     offset+=1;seenOld+=1
    if op in (b' ',b'+'):out.append(body);seenNew+=1
    i+=1
   assert seenOld==oldN and seenNew==newN,(key,seenOld,oldN,seenNew,newN)
  out.extend(oldLines[offset:]);result=b''.join(out)
  assert len(result)==row['targetBytes'] and (sha(result) if key in tm else None)==row['targetSHA256'],key
  results[key]=result
 assert i==len(lines),'Unexpected patch material'
 projected=dict(bm)
 for key,value in results.items():
  if key in tm:projected[key]=sha(value)
  else:projected.pop(key)
 assert projected==tm,'Patch does not reconstruct complete target map'
 return results

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--base',type=Path,help='Read-only exact Native17 root check')
parser.add_argument('--target',type=Path,help='Read-only exact frozen r8 root check')
parser.add_argument('--check-apply',type=Path,help='Reconstruct each changed file in memory against exact Native17 root')
parser.add_argument('--apply',type=Path,help='Apply only to an explicitly supplied isolated exact Native17 source copy')
args=parser.parse_args();assert any(vars(args).values()),'Select a verification action'
result={'status':'SOURCE_HANDOFF_VERIFIED','baseCount':len(bm),'targetCount':len(tm),'deltaFiles':len(m['delta']),'modified':m['counts']['modified'],'added':m['counts']['added'],'removed':m['counts']['removed'],'writes':0}
if args.base:check(args.base,bm);result['baseExact']=True
if args.target:check(args.target,tm);result['targetExact']=True
if args.check_apply:reconstruct(check(args.check_apply,bm));result['patchReconstructsEveryTargetHash']=True
if args.apply:
 dest=check(args.apply,bm)
 assert str(dest) not in (m['base']['root'],m['target']['root']),'Never apply to preserved frozen roots'
 values=reconstruct(dest)
 for key,value in values.items():
  path=dest/key
  if key not in tm:path.unlink();continue
  path.parent.mkdir(parents=True,exist_ok=True)
  mode=stat.S_IMODE(path.stat().st_mode) if path.exists() else 0o644
  fd,name=tempfile.mkstemp(prefix='.source-handoff-',dir=path.parent)
  try:
   with os.fdopen(fd,'wb') as f:f.write(value);f.flush();os.fsync(f.fileno());os.fchmod(f.fileno(),mode)
   os.replace(name,path)
  finally:
   if os.path.exists(name):os.unlink(name)
 check(dest,tm);result['writes']=len(values);result['appliedToIsolatedCopy']=str(dest)
print(json.dumps(result,indent=2))
