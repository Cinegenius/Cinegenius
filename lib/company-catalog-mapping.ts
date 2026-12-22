import {
  CATALOG_COLUMNS, COMPANY_CATALOG_FIELD_LIMIT, COMPANY_CATALOG_FILE_BYTES, catalogCategoryIds, catalogColumnForHeader,
  readCatalogMappingRows, requiredCatalogHeaders, resolveCatalogCategory, type CatalogColumn,
} from './company-catalog';
import {exportSaleCategory} from './company-catalog-import';

type Mapping = {
  headers: Array<{index:number;label:string}>;
  available: CatalogColumn[];
  categories: string[];
};

function analyze(csv:string,trackSpans:boolean) {
  const [header,...rows]=readCatalogMappingRows(csv,trackSpans);
  if(!header||!rows.length||header.values.length<requiredCatalogHeaders.length||
    rows.some(row=>row.values.length!==header.values.length))throw new Error('format');

  const columns=header.values.map(catalogColumnForHeader);
  const recognized=columns.filter((column):column is CatalogColumn=>column!==undefined);
  if(new Set(recognized).size!==recognized.length)throw new Error('duplicate');
  const headers=header.values.flatMap((value,index)=>{
    const label=value.trim();
    return !columns[index]&&label?[{index,label}]:[];
  });
  const available=CATALOG_COLUMNS.filter(column=>!columns.includes(column));
  const categoryColumn=columns.indexOf('category');
  const nameColumn=columns.indexOf('name');
  const unresolved=new Map<string,number[]>();
  // A label can be ambiguous for one article and deterministically resolved by
  // another article's name. Record only the rows still needing a decision.
  if(requiredCatalogHeaders.every(column=>columns.includes(column))){
    rows.forEach(({values},index)=>{
      const label=values[categoryColumn].trim();
      if(!label||resolveCatalogCategory(label,values[nameColumn].trim()))return;
      const affected=unresolved.get(label);
      if(affected)affected.push(index);
      else unresolved.set(label,[index]);
    });
  }
  const mapping:Mapping={headers,available,categories:[...unresolved.keys()]};
  return {mapping,header,rows,categoryColumn,unresolved,hasMode:columns.includes('mode')};
}

/** Only unresolved titles and category labels are exposed to the review UI. */
export function inspectCatalogMapping(csv:string):Mapping {
  try{return analyze(csv,false).mapping;}
  catch{return {headers:[],available:[],categories:[]};}
}

/** Apply one reviewed step to a new string. Keep every untouched cell, separator,
 * quote, embedded line break and physical line number exactly as supplied. */
export function applyCatalogMapping(
  csv:string,
  kind:'header'|'category',
  changes:ReadonlyArray<{index:number;target:string}>,
):string {
  const {mapping,header,rows,categoryColumn,unresolved,hasMode}=analyze(csv,true);
  if((kind!=='header'&&kind!=='category')||!Array.isArray(changes)||!changes.length||
    changes.length>(kind==='header'?mapping.headers.length:mapping.categories.length))throw new Error('invalid');
  const seen=new Set<number>();
  const allowedHeaders=new Set(mapping.headers.map(({index})=>index));
  const available=new Set<string>(mapping.available);
  const edits:Array<{start:number;end:number;value:string}>=[];
  function edit(record:typeof header,column:number,value:string){
    const span=record.spans?.[column];
    if(!span)throw new Error('invalid');
    // Preserve line numbers for validation errors below a multiline label.
    const breaks=record.values[column].match(/\r\n?|\n/g);
    const replacement=breaks?value+breaks.join(' '):value;
    if(replacement.length>COMPANY_CATALOG_FIELD_LIMIT)throw new Error('tooLarge');
    edits.push({...span,value:breaks?'"'+replacement+'"':replacement});
  }
  for(const {index,target} of changes){
    if(!Number.isInteger(index)||index<0||seen.has(index))throw new Error('invalid');
    seen.add(index);
    if(kind==='header'){
      if(!allowedHeaders.has(index)||!available.delete(target))throw new Error('invalid');
      edit(header,index,target);
    }else{
      const label=mapping.categories[index];
      const affected=unresolved.get(label);
      if(!affected||!catalogCategoryIds.has(target))throw new Error('invalid');
      const value=!hasMode&&exportSaleCategory(label)?'Vente > '+target:target;
      for(const row of affected)edit(rows[row],categoryColumn,value);
    }
  }
  const parts:string[]=[];
  let offset=0;
  for(const {start,end,value} of edits.sort((a,b)=>a.start-b.start)){
    parts.push(csv.slice(offset,start),value);
    offset=end;
  }
  parts.push(csv.slice(offset));
  const result=parts.join('');
  if(new TextEncoder().encode(result).length>COMPANY_CATALOG_FILE_BYTES)throw new Error('tooLarge');
  return result;
}
