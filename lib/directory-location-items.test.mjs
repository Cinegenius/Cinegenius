import test from 'node:test';
import assert from 'node:assert/strict';
import {directoryLocationItems,directoryEntityCounts} from './directory-location-items.ts';
const point={lat:47.4979,lng:19.0402};
const item=(id='company-a')=>({id,title:'SYNTHETIC company',city:'Budapest',subtitle:'',href:'/companies/synthetic',image:'',...point});
const branch=(id,extra={})=>({id,label:'Branch '+id,kind:'branch',map_visible:true,location:'Budapest, Hungary',...point,...extra});
const mapped=items=>items.filter(x=>typeof x.lat==='number'&&typeof x.lng==='number');
test('headquarters and same-city branch yield one map point, retaining primary identity',()=>{const result=directoryLocationItems(item(),{additional_locations:[branch('budapest')]},'de');assert.equal(mapped(result).length,1);assert.equal(result[0].id,'company-a');});
test('same-city named branches coalesce even when no headquarters point is visible',()=>{const result=directoryLocationItems({...item(),lat:null,lng:null},{additional_locations:[branch('one'),branch('two')]},'de');assert.equal(mapped(result).length,1);assert.equal(mapped(result)[0].id,'company-a:place:one');assert.deepEqual(directoryEntityCounts(result,null),{total:1,mapped:1,visible:1,outside:0,unmapped:0});});
test('branches in another city retain separate map points while company count stays one',()=>{const result=directoryLocationItems(item(),{additional_locations:[branch('vienna',{lat:48.2082,lng:16.3738,location:'Vienna, Austria'})]},'de');assert.equal(mapped(result).length,2);assert.equal(directoryEntityCounts(result,null).total,1);});
test('two distinct companies in Budapest remain two entries',()=>{const result=['a','b'].flatMap(id=>directoryLocationItems(item(id),{additional_locations:[branch('budapest')]},'de'));assert.equal(mapped(result).length,2);assert.equal(directoryEntityCounts(result,null).total,2);});
test('visibility and work-area exclusions are applied before deduplication',()=>{const result=directoryLocationItems({...item(),lat:null,lng:null},{additional_locations:[branch('hidden',{map_visible:false}),branch('work',{kind:'work_area'}),branch('public')]},'de');assert.deepEqual(mapped(result).map(x=>x.id),['company-a:place:public']);});
test('a filtered-out headquarters cannot suppress an eligible branch',()=>{const result=directoryLocationItems(item(),{additional_locations:[branch('eligible')]},'de',place=>place.id==='eligible');assert.deepEqual(mapped(result).map(x=>x.id),['company-a:place:eligible']);});
test('no coordinates remain unmapped and never become a fabricated point',()=>{const result=directoryLocationItems({...item(),lat:null,lng:null},{additional_locations:[branch('unknown',{lat:null,lng:null})]},'de');assert.equal(mapped(result).length,0);assert.deepEqual(directoryEntityCounts(result,null),{total:1,mapped:0,visible:0,outside:0,unmapped:1});});
test('deduplication never changes stored profile locations or input map identity',()=>{const original=item(),row={additional_locations:[branch('one'),branch('two')]},before=JSON.stringify({original,row});directoryLocationItems(original,row,'de');assert.equal(JSON.stringify({original,row}),before);});

test('legacy crew base points cannot reappear from cached additional places',()=>{
 const result=directoryLocationItems(item('crew'),{additional_locations:[branch('other',{kind:'base',lat:48.2082,lng:16.3738})]},'de');
 assert.equal(mapped(result).length,1);
 assert.equal(result[0].id,'crew');
});
