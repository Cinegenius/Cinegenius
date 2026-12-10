/** Synthetic PostgREST read adapter. Executes real local SQL and column checks;
 * authorization remains in production code and the current database functions. */
export function projectSourceQuery(pg,table,serialize,state){
 if(!['profiles','user_settings','blocks','friendships','listings','privacy_visible_listings','companies','company_members'].includes(table))throw Error('Unexpected source table '+table);
 const values=[],filters=[],field=k=>{if(!/^[a-z_][a-z0-9_]*$/.test(k))throw Error('Invalid fixture field');return k;},param=v=>{values.push(v);return '$'+values.length;};
 let columns='*',ordering='',limit='',single=false;
 const q={select(s){columns=s.split(',').map(k=>field(k.trim())).join(',');return q;},eq(k,v){filters.push(field(k)+'='+param(v));return q;},gt(k,v){filters.push(field(k)+'>'+param(v));return q;},in(k,vs){filters.push(vs.length?field(k)+' IN ('+vs.map(param).join(',')+')':'false');return q;},ilike(k,v){filters.push(field(k)+' ILIKE '+param(v));return q;},order(k){ordering=' ORDER BY '+field(k);return q;},limit(n){if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid fixture limit');limit=' LIMIT '+n;return q;},abortSignal(){return q;},maybeSingle(){single=true;return q;},or(s){
  const m=s.match(/^and\(company_id\.is\.null,user_id\.eq\.(user_[A-Za-z0-9]+)\)(?:,company_id\.in\.\(([a-fA-F0-9,-]+)\))?$/);if(!m)throw Error('Unexpected fixture OR '+s);
  filters.push('((company_id IS NULL AND user_id='+param(m[1])+')'+(m[2]?' OR company_id IN ('+m[2].split(',').map(param).join(',')+')':'')+')');return q;
 },then(resolve,reject){return serialize(async()=>{
  if(state.failSourceTable===table)return{data:null,error:{code:'SYNTHETIC'}};
  const result=await pg.query('SELECT '+columns+' FROM '+table+(filters.length?' WHERE '+filters.join(' AND '):'')+ordering+limit,values);
  if(state.afterSourceRead){const hook=state.afterSourceRead;state.afterSourceRead=null;await hook(table);}
  return{data:single?result.rows[0]??null:result.rows,error:null};
 }).then(resolve,reject);}};return q;
}
