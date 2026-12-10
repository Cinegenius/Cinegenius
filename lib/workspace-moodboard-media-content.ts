/** Bounded container checks, never decoding or executing uploaded media. Codec
 * support is reported by the browser player; this is not a transcoding service. */
export function validMoodboardMedia(bytes:Buffer,mime:string):boolean{
 if(mime==='video/mp4'){
  let at=0,ftyp=false,moov=false,mdat=false,boxes=0;
  while(at+8<=bytes.length&&++boxes<10000){let size=bytes.readUInt32BE(at),header=8;const type=bytes.subarray(at+4,at+8).toString('ascii');if(size===1){if(at+16>bytes.length)return false;const large=bytes.readBigUInt64BE(at+8);if(large>BigInt(bytes.length))return false;size=Number(large);header=16;}if(size===0)size=bytes.length-at;if(size<header||at+size>bytes.length)return false;if(type==='ftyp'){if(at!==0||size<header+8||!['isom','iso2','mp41','mp42','avc1','dash','M4V '].includes(bytes.subarray(at+header,at+header+4).toString('ascii')))return false;ftyp=true;}if(type==='moov'&&size>header)moov=true;if(type==='mdat'&&size>header)mdat=true;at+=size;}
  return at===bytes.length&&ftyp&&moov&&mdat;
 }
 if(mime==='video/webm')return bytes.length>64&&bytes.readUInt32BE(0)===0x1a45dfa3&&bytes.subarray(0,4096).includes(Buffer.from('webm'))&&bytes.includes(Buffer.from([0x18,0x53,0x80,0x67]))&&bytes.includes(Buffer.from([0x16,0x54,0xae,0x6b]))&&bytes.includes(Buffer.from([0x1f,0x43,0xb6,0x75]));
 if(mime==='audio/wav'){
  if(bytes.length<44||bytes.subarray(0,4).toString('ascii')!=='RIFF'||bytes.subarray(8,12).toString('ascii')!=='WAVE'||bytes.readUInt32LE(4)+8!==bytes.length)return false;
  let at=12,format=false,data=false;
  while(at+8<=bytes.length){const type=bytes.subarray(at,at+4).toString('ascii'),size=bytes.readUInt32LE(at+4);at+=8;if(at+size>bytes.length)return false;if(type==='fmt '){if(size<16||![1,3].includes(bytes.readUInt16LE(at))||bytes.readUInt16LE(at+2)<1||bytes.readUInt16LE(at+2)>8||bytes.readUInt32LE(at+4)<8000||bytes.readUInt32LE(at+4)>384000||![8,16,24,32,64].includes(bytes.readUInt16LE(at+14)))return false;format=true;}if(type==='data'&&size>0)data=true;at+=size+(size%2);}
  return at===bytes.length&&format&&data;
 }
 if(mime==='audio/mpeg'){
  let start=0;if(bytes.subarray(0,3).toString('ascii')==='ID3'){if(bytes.length<10||bytes.subarray(6,10).some(b=>b>127))return false;start=10+((bytes[6]<<21)|(bytes[7]<<14)|(bytes[8]<<7)|bytes[9])+((bytes[5]&16)?10:0);}
  for(let at=start;at<Math.min(bytes.length-4,start+4096);at++){const a=bytes[at+1],b=bytes[at+2];if(bytes[at]!==255||(a&224)!==224)continue;const version=(a>>3)&3,layer=(a>>1)&3,rate=b>>4,sampling=(b>>2)&3;if(version===1||layer!==1||rate===0||rate===15||sampling===3)continue;const kbps=(version===3?[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]:[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160])[rate],hz=[44100,48000,32000][sampling]/(version===3?1:version===2?2:4),size=Math.floor((version===3?144:72)*kbps*1000/hz)+((b>>1)&1);if(size>=24&&at+size<=bytes.length)return true;}
 }
 return false;
}
