const maxAudioBytes = 10*1024*1024;
const formats = new Map([
 ['audio/webm','webm'],['audio/ogg','ogg'],['audio/mp4','m4a'],['audio/mpeg','mp3'],
 ['audio/wav','wav'],['audio/flac','flac'],['audio/aac','aac']
]);
const commonHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
function result(body,status=200){return Response.json(body,{status,headers:commonHeaders})}
function error(reason,status){return result({error:reason},status)}
async function fingerprint(input){
 const digest=await crypto.subtle.digest('SHA-256',input);
 return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
}
async function bounded(req){
 if(Number(req.headers.get('content-length'))>maxAudioBytes)return null;
 if(!req.body)return new Uint8Array();
 const reader=req.body.getReader(),chunks=[];let size=0;
 while(true){
  const {value,done}=await reader.read();if(done)break;
  size+=value.byteLength;
  if(size>maxAudioBytes){await reader.cancel();return null}
  chunks.push(value);
 }
 const all=new Uint8Array(size);let offset=0;
 for(const c of chunks){all.set(c,offset);offset+=c.byteLength}
 return all;
}
function looksLikeAudio(b,type){
 if(b.length<12)return false;
 const starts=(s,off=0)=>Array.from(s).every((ch,i)=>ch.charCodeAt(0)===b[off+i]);
 switch(type){
  case 'audio/webm':return b[0]===26&&b[1]===69&&b[2]===223&&b[3]===163;
  case 'audio/ogg':return starts('OggS');
  case 'audio/mp4':return starts('ftyp',4);
  case 'audio/mpeg':return starts('ID3')||(b[0]===255&&(b[1]&224)===224);
  case 'audio/wav':return (starts('RIFF')||starts('RF64'))&&starts('WAVE',8);
  case 'audio/flac':return starts('fLaC');
  case 'audio/aac':return starts('ID3')||(b[0]===255&&(b[1]&240)===240);
  default:return false;
 }
}
function brief(obj){
 return {id:obj.key.split('/').pop(),created:Number(obj.customMetadata.created),type:obj.customMetadata.type,bytes:obj.size}
}
function byteRange(header,size){
 if(!header)return null;
 const m=/^bytes=(\d*)-(\d*)$/.exec(header);
 if(!m||(!m[1]&&!m[2]))return false;
 const start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
 const end=m[2]&&m[1]?Math.min(size-1,Number(m[2])):size-1;
 return start<=end&&start>=0&&Number.isSafeInteger(start)&&Number.isSafeInteger(end)?{offset:start,length:end-start+1}:false;
}
export async function notesApi(req,bucket,user){
 if(!user)return error('Sign in to open your private voice inbox.',401);
 if(!bucket)return error('Voice storage is unavailable. Please retry later.',503);
 const url=new URL(req.url);
 const match=/^\/api\/voice-notes(?:\/([a-f0-9]{32}))?$/.exec(url.pathname);
 if(!match)return error('Unknown note.',404);
 const id=match[1];
 const prefix='orders/'+await fingerprint(new TextEncoder().encode(user))+'/';
 const key=prefix+id;
 const method=req.method;
 if(['PUT','DELETE'].includes(method)){
  if(req.headers.get('X-OrderSpeak')!=='voice-v1'||req.headers.get('sec-fetch-site')==='cross-site')return error('Use the OrderSpeak site to send or delete notes.',403);
 }
 if(!id&&method==='GET'){
  const list=await bucket.list({prefix,limit:101,include:['customMetadata']});
  return result({notes:list.objects.map(brief).sort((a,b)=>b.created-a.created)});
 }
 if(!id)return error('Note ID required.',400);
 if(method==='PUT'){
  const type=(req.headers.get('content-type')||'').split(';')[0].toLowerCase();
  if(!formats.has(type))return error('Choose a supported audio file.',415);
  const bytes=await bounded(req);
  if(!bytes)return error('Choose an audio file under 10 MB.',413);
  if(!looksLikeAudio(bytes,type))return error('This doesn’t look like playable audio. Record again or upload an audio file.',415);
  const hash=await fingerprint(bytes);
  const existing=await bucket.head(key);
  if(existing)return existing.customMetadata.hash===hash?result({note:brief(existing)}):error('This ID is already in use. Please record again.',409);
  if((await bucket.list({prefix,limit:100})).objects.length>=100)return error('The demo inbox is full. Delete an older recording and try again.',409);
  const stored=await bucket.put(key,bytes,{onlyIf:{etagDoesNotMatch:'*'},customMetadata:{created:String(Date.now()),type,hash},httpMetadata:{contentType:type}});
  const obj=stored||await bucket.head(key);
  if(!obj||obj.customMetadata.hash!==hash)return error('Could not verify storage. Retry the same note.',409);
  return result({note:brief(obj)},stored?201:200);
 }
 if(method==='DELETE'){await bucket.delete(key);return result({deleted:true})}
 if(method==='GET'||method==='HEAD'){
  const meta=await bucket.head(key);if(!meta)return error('This voice note was deleted or could not be found.',404);
  const range=byteRange(req.headers.get('range'),meta.size);
  if(range===false)return new Response(null,{status:416,headers:{...commonHeaders,'Content-Range':'bytes */'+meta.size}});
  const headers={...commonHeaders,'Accept-Ranges':'bytes','Content-Type':meta.customMetadata.type,
   'Content-Disposition':'inline; filename="OrderSpeak-'+id.slice(0,8)+'.'+formats.get(meta.customMetadata.type)+'"',
   'Content-Length':String(range?range.length:meta.size)};
  if(range)headers['Content-Range']='bytes '+range.offset+'-'+(range.offset+range.length-1)+'/'+meta.size;
  const obj=method==='HEAD'?null:await bucket.get(key,range?{range}:{});
  if(method==='GET'&&!obj)return error('Voice note unavailable.',404);
  return new Response(obj?.body??null,{status:range?206:200,headers});
 }
 return error('Method unsupported.',405);
}
