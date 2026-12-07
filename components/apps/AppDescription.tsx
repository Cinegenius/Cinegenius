import {appDescriptionBlocks,type DescriptionBlock} from '@/lib/app-description';

function emphasis(text:string) {
 return text.split(/(\*\*[^*\n]+\*\*)/g).map((part,i)=>part.startsWith('**')&&part.endsWith('**')&&part.length>4
  ?<strong key={i} className="font-semibold text-text-primary">{part.slice(2,-2)}</strong>:part);
}

export default function AppDescription({text}:{text:string}) {
 const intro:DescriptionBlock[]=[],sections:{title:string;blocks:DescriptionBlock[]}[]=[];
 for(const block of appDescriptionBlocks(text)){
  if(block.kind==='heading')sections.push({title:block.text,blocks:[]});
  else (sections.at(-1)?.blocks??intro).push(block);
 }
 const tones=['border-emerald-400/25 bg-emerald-950/40','border-sky-400/25 bg-sky-950/40','border-violet-400/25 bg-violet-950/40'];
 const render=(blocks:DescriptionBlock[])=>blocks.map((block,i)=>block.kind==='list'
  ?block.ordered?<ol key={i} className="list-decimal space-y-3 pl-5 marker:text-gold">{block.items.map((item,n)=><li key={n} value={block.numbers?.[n]}>{emphasis(item)}</li>)}</ol>
  :<ul key={i} className="list-disc space-y-3 pl-5 marker:text-gold">{block.items.map((item,n)=><li key={n}>{emphasis(item)}</li>)}</ul>
  :<p key={i} className="whitespace-pre-wrap">{emphasis(block.text)}</p>);
 return <div className="min-w-0 space-y-5 text-sm leading-7 text-text-secondary [overflow-wrap:anywhere]" data-app-description>
  {!!intro.length&&<div className="max-w-3xl space-y-4">{render(intro)}</div>}
  {!!sections.length&&<div className={`grid items-start gap-4 ${sections.length>1?'lg:grid-cols-2':''}`}>
   {sections.map((section,i)=><section key={i} className={`min-w-0 rounded-2xl border p-5 sm:p-6 ${tones[i%tones.length]}`}>
    <h2 className="mb-5 flex items-start gap-3 text-base font-semibold leading-snug text-text-primary"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-gold" aria-hidden="true"/>{emphasis(section.title)}</h2>
    <div className="space-y-4">{render(section.blocks)}</div>
   </section>)}
  </div>}
 </div>;
}
