// Read only MP4 metadata atoms. Never decode, rewrite or upload the media here.
export class MediaFileReadError extends Error {
 constructor(cause){super('Android/browser file access was lost or the selected file is unavailable. Reselect the file to renew access; this is not a codec incompatibility.');this.name='MediaFileReadError';this.code='file_read';this.cause=cause;}
}
export async function readFileSlice(file,start,end){
 try{
  const blob=file.slice(start,end);let result;
  // FileReader is also supported by Android document providers. Keep reads bounded.
  if(typeof FileReader!=='undefined')result=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.onabort=()=>reject(new Error('File read cancelled'));reader.readAsArrayBuffer(blob);});
  else result=await blob.arrayBuffer();
  if(!(result instanceof ArrayBuffer)||result.byteLength!==end-start)throw Error('Selected file returned incomplete bytes');return result;
 }catch(e){throw new MediaFileReadError(e);}
}
export function fileInspectionFailure(error){return {inspectionError:error.message,inspectionErrorCode:error instanceof MediaFileReadError?'file_read':'container_metadata',structuredInspection:false};}
export function sameSelectedFile(a,b){return a.name===b.name&&a.size===b.size&&a.lastModified===b.lastModified;}
function boxes(view,start=0,end=view.byteLength){
 const out=[];for(let p=start;p+8<=end;){let n=view.getUint32(p),h=8;const type=String.fromCharCode(...new Uint8Array(view.buffer,view.byteOffset+p+4,4));
  if(n===1){if(p+16>end)throw Error('Truncated MP4 atom');n=view.getUint32(p+8)*4294967296+view.getUint32(p+12);h=16;}if(n===0)n=end-p;
  if(!Number.isSafeInteger(n)||n<h||p+n>end)throw Error('Invalid MP4 atom length');out.push({type,start:p+h,end:p+n});p+=n;
 }return out;
}
export function inspectMoov(buffer){
 const v=new DataView(buffer),root=boxes(v),moov=root.find(b=>b.type==='moov');if(!moov)throw Error('MP4 metadata missing');
 const children=b=>boxes(v,b.start,b.end),find=(b,t)=>children(b).find(c=>c.type===t),tracks=[];
 for(const trak of children(moov).filter(b=>b.type==='trak')){
  const mdia=find(trak,'mdia');if(!mdia)continue;const h=find(mdia,'hdlr'),mdhd=find(mdia,'mdhd'),minf=find(mdia,'minf');if(!h||!mdhd||!minf)continue;
  const handler=String.fromCharCode(...new Uint8Array(buffer,h.start+8,4)),stbl=find(minf,'stbl');if(!stbl)continue;
  const stsd=find(stbl,'stsd'),stts=find(stbl,'stts');if(!stsd||stsd.end-stsd.start<8)continue;const entries=boxes(v,stsd.start+8,stsd.end);if(entries.length!==1)throw Error('Multiple codec descriptions need external verification');
  const codec=entries[0].type,entry=entries[0],version=v.getUint8(mdhd.start),scale=v.getUint32(mdhd.start+(version===1?20:12));let sampleCount=0,ticks=0,minDelta=Infinity,maxDelta=0;
  if(stts){const count=v.getUint32(stts.start+4);if(count>100000||stts.start+8+count*8>stts.end)throw Error('Invalid sample timing');for(let i=0;i<count;i++){const p=stts.start+8+i*8,c=v.getUint32(p),d=v.getUint32(p+4);sampleCount+=c;ticks+=c*d;minDelta=Math.min(minDelta,d);maxDelta=Math.max(maxDelta,d);}}
  const t={handler,codec,samples:sampleCount,timescale:scale,frameRate:scale&&ticks?sampleCount*scale/ticks:null,variableFrameRate:minDelta!==maxDelta};
  if(handler==='soun'&&entry.end-entry.start>=28){t.channels=v.getUint16(entry.start+16);t.sampleRate=v.getUint32(entry.start+24)/65536;}
  tracks.push(t);
 }
 const videos=tracks.filter(t=>t.handler==='vide'),audio=tracks.filter(t=>t.handler==='soun');if(videos.length!==1)throw Error('Exactly one video track required for this test');const video=videos[0];
 return {videoCodec:({'avc1':'h264','avc3':'h264','hvc1':'hevc','hev1':'hevc'})[video.codec]||video.codec,videoSampleEntry:video.codec,frameRate:video.frameRate,variableFrameRate:video.variableFrameRate,audioCodec:audio.length?audio.every(t=>t.codec==='mp4a')?'mp4a_unverified_object_type':audio.map(t=>t.codec).join(','):'none',audioTracks:audio.length,audioSampleRate:audio[0]?.sampleRate??null,audioChannels:audio[0]?.channels??null,metadataVerified:false,structuredInspection:true,validationNotes:'MP4 sample entries and timing inspected; AAC object type, bitrate, HDR/color and platform processing acceptance require verification. No quality changes.'};
}
export async function inspectMp4File(file){
 let p=0,atoms=0;while(p+8<=file.size){if(++atoms>10000)throw Error('MP4 atom count exceeds inspection budget');const b=await readFileSlice(file,p,Math.min(file.size,p+16)),v=new DataView(b);let n=v.getUint32(0);const type=String.fromCharCode(...new Uint8Array(b,4,4));if(n===1){if(b.byteLength<16)throw Error('Truncated header');n=v.getUint32(8)*4294967296+v.getUint32(12);}if(n===0)n=file.size-p;if(!Number.isSafeInteger(n)||n<8||p+n>file.size)throw Error('Invalid MP4 container');if(type==='moov'){if(n>16*1048576)throw Error('Metadata exceeds safe on-device inspection budget');return inspectMoov(await readFileSlice(file,p,p+n));}p+=n;}throw Error('MP4 moov metadata not found');
}
