import 'server-only';
import sharp from 'sharp';
/** Separate raster, no metadata or original bytes. Matches the accepted softer preview. */
export async function blurLocationPreview(bytes:Uint8Array):Promise<Buffer>{
 const small=await sharp(bytes,{limitInputPixels:40_000_000,animated:false}).rotate().resize({width:160,height:160,fit:'inside',withoutEnlargement:true}).toBuffer();
 return sharp(small).resize({width:800,height:800,fit:'inside'}).blur(7).webp({quality:75}).toBuffer();
}
