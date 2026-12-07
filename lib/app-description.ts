export type DescriptionBlock = {kind:'paragraph'|'heading';text:string}|{kind:'list';ordered:boolean;items:string[];numbers?:number[]};

/** A deliberately small text format. HTML, URLs and embedded media remain text. */
export function appDescriptionBlocks(value:string):DescriptionBlock[] {
 const blocks:DescriptionBlock[]=[];
 for(const line of value.replace(/\r\n?/g,'\n').split('\n')) {
  if(!line.trim()){blocks.push({kind:'paragraph',text:''});continue;}
  const heading=/^#{1,3}\s+(.+)$/.exec(line);
  if(heading){blocks.push({kind:'heading',text:heading[1]});continue;}
  const item=/^\s*(?:[-*•]\s+|(\d{1,9})[.)]\s+)(.+)$/.exec(line);
  const last=blocks.at(-1);
  if(item){const ordered=item[1]!==undefined;if(last?.kind==='list'&&last.ordered===ordered){last.items.push(item[2]);if(ordered)last.numbers?.push(Number(item[1]));}else blocks.push({kind:'list',ordered,items:[item[2]],...(ordered?{numbers:[Number(item[1])]}:{})});}
  else if(last?.kind==='paragraph'&&last.text)last.text+='\n'+line;
  else blocks.push({kind:'paragraph',text:line});
 }
 return blocks.filter(block=>block.kind!=='paragraph'||block.text);
}

export type DescriptionFormat='bold'|'heading'|'bullets'|'numbered';
export function formatAppDescription(value:string,start:number,end:number,format:DescriptionFormat) {
 if(format==='bold'){
  const selected=value.slice(start,end);
  if(start>=2&&value.slice(start-2,start)==='**'&&value.slice(end,end+2)==='**')
   return {value:value.slice(0,start-2)+selected+value.slice(end+2),start:start-2,end:end-2};
  const lines=selected.split('\n'),already=lines.filter(Boolean).every(line=>/^\*\*[^*]+\*\*$/.test(line))&&!!selected;
  const replacement=already?lines.map(line=>line?line.slice(2,-2):line).join('\n')
   :lines.map(line=>line?`**${line}**`:line).join('\n')||'****';
  const inset=!already&&lines.length===1?2:0;
  return {value:value.slice(0,start)+replacement+value.slice(end),start:start+inset,end:start+replacement.length-inset};
 }
 const from=start===0?0:value.lastIndexOf('\n',start-1)+1;
 const adjustedEnd=end>start&&value[end-1]==='\n'?end-1:end;
 const newline=value.indexOf('\n',adjustedEnd),to=newline<0?value.length:newline;
 const lines=value.slice(from,to).split('\n');
 const marker=format==='heading'?/^#{1,3}\s+/:format==='bullets'?/^[-*•]\s+/:/^\d+[.)]\s+/;
 const remove=lines.every(line=>marker.test(line));
 const replacement=lines.map((line,i)=>remove?line.replace(marker,''):(format==='heading'?'## ':format==='bullets'?'- ':`${i+1}. `)+line.replace(/^(?:#{1,3}|[-*•]|\d+[.)])\s+/, '')).join('\n');
 return {value:value.slice(0,from)+replacement+value.slice(to),start:from,end:from+replacement.length};
}
