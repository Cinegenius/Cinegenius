import test from 'node:test';
import assert from 'node:assert/strict';
import {SHOT_ASPECTS, originalShotCrop, shotCropRect, constrainShotCrop, moveShotCrop} from './shots-crop.ts';

for (const aspect of SHOT_ASPECTS) test(`bounded ${aspect} crop at either edge, portrait and landscape originals`,()=>{
 for(const [width,height] of [[1600,1200],[1200,1600],[1,1]])for(const zoom of [1,2,4])for(const x of [-1,.5,2])for(const y of [-1,.5,2]){
  const crop=constrainShotCrop(width,height,{aspect,x,y,zoom});const r=shotCropRect(width,height,crop);
  assert.ok(r.x>=-1e-9&&r.y>=-1e-9&&r.x+r.width<=width+1e-9&&r.y+r.height<=height+1e-9);
  const expected=aspect==='original'?width/height:aspect.split(':').reduce((a,b)=>Number(a)/Number(b));
  assert.ok(Math.abs(r.width/r.height-expected)<1e-9);
 }
});
test('drag direction, edge clamp and original reset do not accumulate destructive crops',()=>{
 const crop={...originalShotCrop(),aspect:'1:1',zoom:2};
 const moved=moveShotCrop(1600,1200,crop,60,-30,300);
 assert.equal(moved.x,.425);assert.equal(moved.y,.55);
 const edge=moveShotCrop(1600,1200,crop,10000,-10000,300);
 assert.deepEqual(shotCropRect(1600,1200,edge),{x:0,y:600,width:600,height:600,zoom:2});
 assert.deepEqual(shotCropRect(1600,1200,originalShotCrop()),{x:0,y:0,width:1600,height:1200,zoom:1});
});
test('invalid geometry fails closed and zoom remains bounded',()=>{
 for(const invalid of [{zoom:NaN},{x:Infinity},{aspect:'fake'}])assert.throws(()=>shotCropRect(1600,1200,{...originalShotCrop(),...invalid}));
 assert.throws(()=>shotCropRect(0,1200,originalShotCrop()));
 assert.equal(constrainShotCrop(1600,1200,{...originalShotCrop(),zoom:100}).zoom,4);
 assert.equal(constrainShotCrop(1600,1200,{...originalShotCrop(),zoom:-1}).zoom,1);
});
