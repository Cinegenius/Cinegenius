import sharp from 'sharp';

/** HEIC originals are preserved, never transcoded or rendered as website media.
 * This bounds their container; the actual native ImageIO decoder is mandatory
 * before import. JPEG thumbnails provide the separately decoded list preview. */
export function inspectWorkingHEIC(bytes:Buffer) {
 const fail=():never=>{throw new Error('working_image_invalid');};
 if(bytes.length<24||bytes.length>25*1024*1024)fail();
 let count=0,ftyp=0,meta=0,mdat=0,ispe=0;
 const containers=new Set(['meta','iprp','ipco','dinf','dref']);
 function boxes(start:number,end:number,depth:number) {
  if(depth>8)fail();let at=start;
  while(at<end){
   if(++count>10000||end-at<8)fail();let size=bytes.readUInt32BE(at),header=8;const kind=bytes.toString('latin1',at+4,at+8);
   if(size===1){if(end-at<16)fail();const n=bytes.readBigUInt64BE(at+8);if(n>BigInt(end-at))fail();size=Number(n);header=16;}
   if(size===0)size=end-at;if(size<header||size>end-at)fail();const body=at+header,limit=at+size;
   if(depth===0&&kind==='ftyp'){
    if(++ftyp!==1||size-header<12||(size-header)%4!==0)fail();
    const brands=[bytes.toString('ascii',body,body+4)];for(let p=body+8;p<limit;p+=4)brands.push(bytes.toString('ascii',p,p+4));
    if(!brands.some(b=>['heic','heix'].includes(b))||brands.includes('avif')||brands.includes('avis'))fail();
   }
   if(depth===0&&kind==='meta')meta++;if(depth===0&&kind==='mdat'&&limit>body)mdat++;
   if(kind==='ispe'){
    if(limit-body!==12||bytes.readUInt32BE(body)!==0)fail();const w=bytes.readUInt32BE(body+4),h=bytes.readUInt32BE(body+8);
    if(!w||!h||w>32768||h>32768||w>120000000/h)fail();ispe++;
   }
   if(kind==='url '&&(limit-body!==4||bytes.readUInt32BE(body)!==1))fail();
   if(kind==='urn ')fail();
   if(containers.has(kind)){const skip=kind==='meta'?4:kind==='dref'?8:0;if(limit-body<skip)fail();boxes(body+skip,limit,depth+1);}
   at=limit;
  }
  if(at!==end)fail();
 }
 boxes(0,bytes.length,0);if(ftyp!==1||meta!==1||mdat<1||ispe<1)fail();
}

export async function validateWorkingImage(bytes:Buffer,mime:string) {
 if(mime==='image/heic'){inspectWorkingHEIC(bytes);return;}
 if(!['image/jpeg','image/png'].includes(mime)||bytes.length<1||bytes.length>25*1024*1024)throw new Error('working_image_invalid');
 const image=sharp(bytes,{limitInputPixels:120_000_000,failOn:'warning'}),metadata=await image.metadata();
 if(metadata.format!==(mime==='image/jpeg'?'jpeg':'png')||!metadata.width||!metadata.height||metadata.width>32768||metadata.height>32768||(metadata.pages??1)!==1)throw new Error('working_image_invalid');
 await image.stats();
}
