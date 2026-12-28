import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { inspectShotVideo, normalizeShotVideo } from './shots-video.ts';
import { importShotClip } from './shots-video-client.ts';
import { shotsFixture, shotRequest } from './shots-test-fixture.mjs';
const clip = readFileSync(new URL('./fixtures/shots/synthetic-lime.mp4', import.meta.url));
let f, poster;
before(async () => { f = await shotsFixture(); poster = await sharp({create:{width:160,height:120,channels:3,background:'#00ff00'}}).jpeg().toBuffer(); });
after(async () => f?.close());

test('a local poster waits for opaque video pixels and releases the decoder on success and failure', async () => {
  const previous = globalThis.document;
  const file = new File([clip], 'clip.mp4', { type: 'video/mp4' });
  const signal = new AbortController().signal;
  let attached = false, draws = 0, encodeEmpty = false;
  const video = {
    videoWidth: 160, videoHeight: 120, duration: 1, style: {},
    readyState: 1, HAVE_CURRENT_DATA: 2,
    set src(_) { queueMicrotask(() => this.onloadedmetadata()); },
    set currentTime(time) { assert.equal(time, 0); queueMicrotask(() => this.onloadeddata()); },
    setAttribute() {}, removeAttribute() {}, pause() {}, load() {},
    remove() { attached = false; },
  };
  const canvas = {
    getContext: () => ({
      drawImage() { assert.ok(attached); draws++; },
      getImageData: () => ({ data: [0, 0, 0, draws > 1 ? 255 : 0] }),
    }),
    toBlob: callback => callback(new Blob(encodeEmpty ? [] : [poster], { type: 'image/jpeg' })),
  };
  globalThis.document = {
    body: { append(node) { assert.equal(node, video); attached = true; } },
    createElement: tag => tag === 'video' ? video : canvas,
  };
  try {
    const result = await importShotClip(file, signal);
    assert.equal(result.blob.size, poster.length);
    assert.equal(draws, 2);
    assert.equal(video.preload, 'metadata');
    assert.equal(video.onloadedmetadata, null);
    assert.equal(attached, false);
    encodeEmpty = true;
    await assert.rejects(importShotClip(file, signal), /invalid_video/);
    assert.equal(attached, false);
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});

test('real synthetic H264 MP4 is bounded, keeps sample offsets, and loses user metadata', () => {
  assert.deepEqual(inspectShotVideo(clip), {width:160,height:120,seconds:1});
  const clean = normalizeShotVideo(clip);
  assert.equal(clean.length,clip.length);assert.deepEqual(inspectShotVideo(clean),inspectShotVideo(clip));
  const marker = clip.indexOf(Buffer.from('mdat')); assert.ok(marker>0);
  assert.deepEqual(Buffer.from(clean).subarray(marker+4),clip.subarray(marker+4));
  assert.notDeepEqual(clean,clip);
});
test('truncated, oversize, unsupported codec, external track and overlong clip fail before upload', () => {
  const codec=Buffer.from(clip),external=Buffer.from(clip),duration=Buffer.from(clip);
  codec.write('hvc1',codec.indexOf(Buffer.from('avc1'),40));
  const url=external.indexOf(Buffer.from('url '));external.writeUInt32BE(0,url+4);
  const mvhd=duration.indexOf(Buffer.from('mvhd'));duration.writeUInt32BE(100000000,mvhd+20);
  for(const value of [clip.subarray(0,64),clip.subarray(0,-1),Buffer.alloc(4*1024*1024),codec,external,duration])assert.throws(()=>inspectShotVideo(value));
});
test('real clip upload, poster-bound idempotency, authenticated ranges and expired private playback', async () => {
  const requestId=randomUUID();
  const upload=async(picture=poster)=>{
    const form=new FormData();for(const[k,v]of Object.entries({requestId,audience:'community',format:'landscape',look:'original',grain:'0'}))form.set(k,v);
    form.set('photo',new File([clip],'clip.mp4',{type:'video/mp4'}));form.set('poster',new File([picture],'poster.jpg',{type:'image/jpeg'}));
    return f.api.shotsPublishRoute(shotRequest('/api/shots','alice',{method:'POST',body:form}));
  };
  const published=await upload();assert.equal(published.status,201,f.state.sqlError);const {item}=await published.json();assert.equal(item.kind,'video');
  assert.equal((await upload()).status,200);assert.equal(f.objects.size,2);
  const changed=await sharp({create:{width:160,height:120,channels:3,background:'#ff0000'}}).jpeg().toBuffer();assert.equal((await upload(changed)).status,409);
  const read=range=>f.api.shotsMediaRoute(new Request('https://cinegenius.co'+item.media.full,{headers:range?{Range:range}:{}}),item.id,'full');
  const full=await read();assert.equal(full.headers.get('content-type'),'video/mp4');const bytes=Buffer.from(await full.arrayBuffer());assert.deepEqual(bytes,Buffer.from(normalizeShotVideo(clip)));
  for(const [range,start,end]of [['bytes=0-15',0,16],['bytes=-16',bytes.length-16,bytes.length],['bytes=16-',16,bytes.length]]){
    const response=await read(range);assert.equal(response.status,206);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes.subarray(start,end));assert.match(response.headers.get('cache-control'),/no-store/);
  }
  for(const range of ['bytes=999999-','bytes=10-2','bytes=0-1,4-8','bytes=-0'])assert.equal((await read(range)).status,416);
  await f.pg.query("UPDATE shots_private.shots SET published_at=date_trunc('milliseconds',now()-interval '25 hours'),expires_at=date_trunc('milliseconds',now()-interval '1 hour') WHERE id=$1",[item.id]);
  f.state.actor='bob';assert.equal((await read('bytes=0-1')).status,404);f.state.actor='alice';assert.equal((await read('bytes=0-1')).status,206);assert.equal((await f.cleanup.runShotsCleanup()).purged,0);
});
