import {mkdir,readdir,readFile,writeFile,unlink,link} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import {notesApi} from './api.mjs';

// This adapter keeps test audio out of the public source directory.
export function localStore(dir){
 const path=key=>join(dir,key.split('/').pop()+'.note');
 async function read(key,onlyHead){
  try{
   const file=path(key);
   if(onlyHead){
    const {open}=await import('node:fs/promises');
    const handle=await open(file,'r');
    try{const header=Buffer.alloc(512);await handle.read(header,0,512,0);
     return {key,...JSON.parse(header.toString().trim())};
    }finally{await handle.close()}
   }
   const raw=await readFile(file);
   return {key,...JSON.parse(raw.subarray(0,512).toString().trim()),body:raw.subarray(512)};
  }catch(e){if(e.code==='ENOENT')return null;throw e}
 }
 return {
  head:key=>read(key,true),
  async get(key,{range}={}){
   const obj=await read(key,false);if(obj&&range)obj.body=obj.body.subarray(range.offset,range.offset+range.length);return obj
  },
  async list({prefix,limit}){
   const names=await readdir(dir).catch(e=>{if(e.code==='ENOENT')return [];throw e});
   const objects=await Promise.all(names.filter(f=>/^[0-9a-f]{32}\.note$/.test(f)).slice(0,limit).map(f=>read(prefix+f.slice(0,32),true)));
   return {objects:objects.filter(Boolean)}
  },
  async put(key,bytes,{customMetadata}){
   await mkdir(dir,{recursive:true,mode:0o700});
   const tmp=join(dir,randomUUID()+'.tmp');
   const header=JSON.stringify({customMetadata,size:bytes.byteLength}).padEnd(512,' ');
   await writeFile(tmp,Buffer.concat([Buffer.from(header),bytes]),{flag:'wx',mode:0o600});
   try{await link(tmp,path(key))}catch(e){if(e.code==='EEXIST')return null;throw e}finally{await unlink(tmp)}
   return read(key,true);
  },
  async delete(key){try{await unlink(path(key))}catch(e){if(e.code!=='ENOENT')throw e}}
 }
}
export async function handleNotes(req,res,bucket){
 const input=new Request('http://localhost'+req.url,{
   method:req.method,headers:req.headers,...(req.method==='PUT'?{body:Readable.toWeb(req),duplex:'half'}:{})
 });
 const out=await notesApi(input,bucket,'local-demo');
 res.writeHead(out.status,Object.fromEntries(out.headers));
 res.end(Buffer.from(await out.arrayBuffer()));
}
