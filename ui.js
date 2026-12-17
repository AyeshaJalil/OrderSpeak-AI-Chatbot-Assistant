"use strict";
const E=window.OrderSpeak,$=id=>document.getElementById(id);
const isServer=location.protocol.startsWith('http')&&document.documentElement.dataset.server==='true';
let state=E.createState(),data=E.intro(state),tab='chat',busy=false;let config={ai:false,voice:false};
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
const btn=(label,fn,cls)=>{const b=el('button',cls,label);b.type='button';b.onclick=fn;return b};
const rupee=n=>'Rs. '+E.money(n);
async function api(path,body){const opt=body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)};const r=await fetch(path,opt);if(!r.ok)throw new Error((await r.json().catch(()=>({}))).error||'Request failed. Please try again.');return r.json()}
function notice(t=''){$('notice').textContent=t;}
async function perform(fn){if(busy)return;busy=true;notice();renderControls();try{data=await fn();render()}catch(e){notice(e.message)}finally{busy=false;renderControls()}}
function send(t){t=(t||'').trim();if(!t||busy)return;setTab('chat');$('message').value='';perform(async()=>isServer?api('/api/chat/message',{text:t}):E.handleText(state,t))}
function act(a){if(a.type==='history'){setTab('history');return}if(a.type==='invoice'){invoice(a.id);return}perform(async()=>isServer?api('/api/chat/action',a):E.action(state,a))}
function current(type,extra={}){act({type,version:data.version,...extra})}
function renderControls(){$('confirm').disabled=busy||!data.draft.ready;$('cancel').disabled=busy||(!data.draft.lines.length&&!data.pending.length);$('message').disabled=busy;$('reset').disabled=busy;}
function renderMessages(){const m=$('messages');m.replaceChildren();data.messages.forEach((msg,i)=>{
 const row=el('div','msg '+msg.role);row.append(el('div','mini',msg.role==='user'?'AG':'O.'));
 const body=el('div','msg-body');body.append(el('div','bubble',msg.text));
 if(msg.actions?.length){const a=el('div','actions');msg.actions.forEach(action=>{const b=btn(action.label,()=>act(action),action.type==='confirm'?'primary':'');if(action.version!==undefined&&action.version!==data.version)b.disabled=true;a.append(b)});body.append(a)}
 row.append(body);m.append(row)
});m.scrollTop=m.scrollHeight}
function renderDraft(){const root=$('draft');root.replaceChildren();$('lineCount').textContent=data.draft.lines.length+' items';$('total').textContent=rupee(data.draft.total);$('draftNote').textContent=data.pending.length?'Resolve all questions in chat before confirming.':data.draft.lines.some(l=>l.short)?'Adjust unavailable quantities before confirming.':'Stock reserved only on confirmation.';
 if(!data.draft.lines.length){const p=el('div','empty');p.append(el('div','initial','▤'),el('strong','','Your order is empty'),el('div','','Send a message or add items from the catalogue.'));root.append(p)}
 for(const l of data.draft.lines){const box=el('div','line');const top=el('div','line-top');const desc=el('div');desc.append(el('strong','',l.name),el('div','small',l.size+' · '+rupee(l.price)+' / '+l.unitLabel));top.append(desc,el('strong','amount',rupee(l.total)));const q=el('div','quantity');const minus=btn('−',()=>l.qty===1?current('remove',l):current('adjust',{id:l.id,unit:l.unit,qty:l.qty-1}));minus.setAttribute('aria-label','Decrease '+l.name);const plus=btn('+',()=>current('adjust',{id:l.id,unit:l.unit,qty:l.qty+1}));plus.setAttribute('aria-label','Increase '+l.name);q.append(minus,el('span','',l.qty+' '+l.unitLabel+(l.qty>1?'s':'')),plus,btn('Remove',()=>current('remove',l),'remove'));box.append(top,q);if(l.short)box.append(el('div','warn','Needs '+l.required+' units · '+l.stock+' in stock'));root.append(box)}
 if(data.pending.length)root.append(el('div','warn',data.pending.length+' unresolved item'+(data.pending.length>1?'s':'')+'. See assistant questions.'));
}
function setTab(t){tab=t;document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));$('messages').classList.toggle('hidden',t!=='chat');$('chatControls').classList.toggle('hidden',t!=='chat');$('toolview').classList.toggle('hidden',t==='chat');$('pageTitle').textContent=({chat:'Order assistant',catalog:'Product catalogue',history:'Order history'})[t];$('subtitle').textContent=({chat:'Your distributor in one conversation',catalog:'Sample wholesale prices and live demo stock',history:'Confirmed orders and downloadable invoices'})[t];renderTool();if(t==='chat')$('messages').scrollTop=$('messages').scrollHeight}
function renderTool(){const root=$('toolview');root.replaceChildren();if(tab==='catalog'){const search=el('input','search');search.placeholder='Search products…';search.setAttribute('aria-label','Search products');const list=el('div');function items(){list.replaceChildren();const term=search.value.toLowerCase();for(const p of data.catalog.filter(p=>(p.name+' '+p.size).toLowerCase().includes(term))){const row=el('div','product'),info=el('div');info.append(el('strong','',p.name+' · '+p.size),el('p','small',rupee(p.price)+' / '+p.unit+' · '+rupee(p.carton)+' / carton'),el('p','small',p.stock+' units available · '+p.pack+' per carton'));const group=el('div','group');group.append(btn('+ 1 '+p.unit,()=>{current('add',{id:p.id,unit:'unit',qty:1});}),btn('+ 1 carton',()=>{current('add',{id:p.id,unit:'carton',qty:1});}));row.append(info,group);list.append(row)}}search.oninput=items;root.append(search,list);items()}else if(tab==='history'){for(const o of data.orders){const box=el('div','historic');const top=el('div','product');const title=el('div');title.append(el('strong','',o.id),el('div','small',o.date+(o.sample?' · Seed order':'')),el('div','status',o.status));top.append(title,el('strong','',rupee(o.total)));box.append(top);for(const l of o.lines)box.append(el('div','small',l.name+' · '+l.size+' × '+l.qty+' '+l.unitLabel+' — '+rupee(l.total)));box.append(btn('Download PDF invoice',()=>invoice(o.id)));root.append(box)}}}
function render(){renderMessages();renderDraft();renderControls();renderTool()}
function invoice(id){const o=data.orders.find(o=>o.id===id);if(!o)return;const lines=['ORDERSPEAK AI | DEMO INVOICE','Invoice '+o.id+'    Date '+o.date,'Customer: '+data.retailer,'Status: '+o.status,'',...o.lines.map(l=>l.name+' '+l.size+' | '+l.qty+' '+l.unitLabel+' x PKR '+l.price+' | PKR '+l.total),'','TOTAL: PKR '+o.total,'','Sample prices. No payment collected.'];const esc=s=>String(s).replace(/[^\x20-\x7E]/g,' ').replace(/[\\()]/g,'\\$&');const contents='BT /F1 12 Tf 50 790 Td 19 TL '+lines.map((l,i)=>(i?'T* ':'')+'('+esc(l)+') Tj').join(' ')+' ET';const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+contents.length+' >>\nstream\n'+contents+'\nendstream'];let pdf='%PDF-1.4\n',offsets=[0];objects.forEach((s,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+s+'\nendobj\n'});const pos=pdf.length;pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+pos+'\n%%EOF';const url=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}));const a=el('a');a.href=url;a.download=o.id+'-invoice.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
async function transcribe(blob,filename){if(busy)return;if(!config.voice)return;if(blob.size>10*1024*1024){notice('Use an audio file under 10 MB.');return}busy=true;renderControls();notice('Transcribing voice note…');try{const r=await fetch('/api/chat/voice',{method:'POST',headers:{'Content-Type':blob.type||'application/octet-stream','X-Filename':filename},body:blob});const j=await r.json();if(!r.ok)throw new Error(j.error||'Could not transcribe');$('message').value=j.text;notice('Review the transcript in the message field, then send.');}catch(e){notice(e.message)}finally{busy=false;renderControls();$('message').focus()}}
// Record first. Transcription is an independent opt-in action after preview.
function openVoiceDialog(source){
 const modal=el('dialog','voice-sheet');
 const heading=el('h2','','Voice note');
 const hint=el('p','','');
 hint.setAttribute('role','status');
 const audio=el('audio');
 audio.controls=true;audio.hidden=true;
 const buttons=el('div','voice-actions');
 const cancelButton=btn('Discard',close);
 const stopButton=btn('Stop recording',stop,'primary');
 const sendButton=btn('Send voice note',submit,'primary');
 const transcriptButton=btn('Transcribe instead',()=>{
   const copy=note;
   close();
   transcribe(copy, 'voice.'+ext(copy.type));
 });
 const selectButton=btn('Upload audio',()=>{$('file').click()});
 const full=el('a','','Open voice orders and inbox');
 full.href='voice.html';full.target='_blank';full.rel='noopener';
 const lookup={webm:'audio/webm',mp3:'audio/mpeg',m4a:'audio/mp4',mp4:'audio/mp4',wav:'audio/wav',ogg:'audio/ogg',opus:'audio/ogg',aac:'audio/aac',flac:'audio/flac'};
 function ext(type){return Object.keys(lookup).find(k=>lookup[k]===type)||'webm'}
 const uid=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
 let rec,trackStream,disposed=false,note=null,url,tick,sending=false;
 function release(){
  clearInterval(tick);
  trackStream?.getTracks().forEach(t=>t.stop());
 }
 function close(){
  if(sending)return;
  disposed=true;
  if(rec?.state==='recording')rec.stop();
  release();audio.pause();
  if(url)URL.revokeObjectURL(url);
  modal.close();modal.remove();
 }
 function stop(){
  if(rec?.state==='recording'){rec.stop();release();stopButton.disabled=true}
 }
 function failed(message){
  release();hint.textContent=message;
  buttons.replaceChildren(cancelButton,selectButton);
  cancelButton.textContent='Close';
 }
 function preview(blob){
  if(disposed)return;
  if(!blob?.size||blob.size>10*1024*1024)return failed('Choose a non-empty audio file up to 10 MB.');
  const type=blob.type.split(';')[0].toLowerCase();
  const mime=Object.values(lookup).includes(type)?type:lookup[(blob.name||'').split('.').pop().toLowerCase()];
  if(!mime)return failed('Please choose an audio file such as WAV, MP3, WebM or M4A.');
  note=blob.slice(0,blob.size,mime);
  url=URL.createObjectURL(note);audio.src=url;audio.hidden=false;
  heading.textContent='Review your voice note';
  hint.textContent=isServer?'Send this recording to the local distributor inbox.':'This demo saves the note in your browser. Use the local server for website storage.';
  buttons.replaceChildren(cancelButton,sendButton);
  if(config.voice)buttons.append(transcriptButton);
 }
 async function submit(){
  if(!note||sending)return;
  sending=true;audio.pause();cancelButton.disabled=sendButton.disabled=transcriptButton.disabled=true;
  hint.textContent='Sending…';
  try{
   if(isServer){
    const res=await fetch('/api/voice-notes/'+uid,{method:'PUT',headers:{'Content-Type':note.type,'X-OrderSpeak':'voice-v1'},body:note,signal:AbortSignal.timeout(35000)});
    const result=await res.json();
    if(!res.ok||result.note?.id!==uid)throw new Error(result.error||'Could not verify delivery. Try again.');
   }else{
    await new Promise((ok,fail)=>{
     const req=indexedDB.open('orderspeak-voice-v1',1);
     req.onupgradeneeded=()=>req.result.createObjectStore('notes',{keyPath:'id'});
     req.onerror=()=>fail(new Error('Could not open browser storage. Try a normal browser tab.'));
     req.onsuccess=()=>{
      const db=req.result,tx=db.transaction('notes','readwrite');
      tx.oncomplete=()=>{db.close();ok()};
      tx.onabort=()=>{db.close();fail(new Error('Could not save the audio. Check available storage.'))};
      tx.objectStore('notes').put({id:uid,blob:note,created:Date.now(),type:note.type});
     };
    });
   }
   heading.textContent=isServer?'Voice note received':'Voice note saved in this browser';
   hint.textContent='No order has been confirmed. Open the distributor inbox to play the note.';
   full.href='voice.html#inbox';full.textContent='Open distributor inbox';
   buttons.replaceChildren(btn('Done',close,'primary'));
  }catch(err){hint.textContent=err.message+' Your recording is still available.'}
  finally{sending=false;cancelButton.disabled=sendButton.disabled=transcriptButton.disabled=false}
 }
 modal.append(heading,hint,audio,buttons,full);
 modal.oncancel=e=>{e.preventDefault();close()};
 document.body.append(modal);modal.showModal();
 buttons.append(cancelButton);
 if(source){preview(source);return}
 hint.textContent='Allow microphone access to start recording.';
 (async()=>{
  try{
   if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw new Error('No recorder');
   trackStream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
   if(disposed){release();return}
   rec=new MediaRecorder(trackStream);
   const chunks=[];let broken=false;
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   rec.onerror=()=>{broken=true;failed('Recording stopped unexpectedly. Try uploading a file.')};
   rec.onstop=()=>{release();if(!disposed&&!broken)preview(new Blob(chunks,{type:rec.mimeType||chunks[0]?.type||'audio/webm'}))};
   rec.start(500);buttons.append(stopButton);
   const started=Date.now();
   function counter(){
    const t=Math.floor((Date.now()-started)/1000);
    hint.textContent='Recording · '+t+' of 60 seconds';
    if(t>=60)stop();
   }
   counter();tick=setInterval(counter,250);
  }catch(err){if(!disposed)failed(err.name==='NotAllowedError'?'Allow microphone access in the browser’s site settings or upload audio.':'Microphone unavailable. Try a normal Chrome or Edge tab, or upload an audio file.')}
 })();
}
$('mic').onclick=()=>openVoiceDialog();
$('attach').onclick=()=>$('file').click();
$('file').onchange=()=>{
 const file=$('file').files[0];$('file').value='';
 if(file){document.querySelector('dialog.voice-sheet button')?.click();openVoiceDialog(file)}
};
$('compose').onsubmit=e=>{e.preventDefault();send($('message').value)};
$('confirm').onclick=()=>current('confirm');$('cancel').onclick=()=>current('cancel');
$('reset').onclick=()=>{if(busy)return;perform(async()=>{if(isServer)return api('/api/reset',{});state=E.createState();return E.intro(state)});setTab('chat')};
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
document.querySelectorAll('[data-prompt]').forEach(b=>b.onclick=()=>{setTab('chat');$('message').value=b.dataset.prompt;$('message').focus()});
[['Place a mixed-language order','2 cartons Dalda oil aur 5 packets cheeni'],['Repeat with double oil','Pichlay haftay wala order bhej dein, bas oil double kar dein'],['Handle low stock','10 cartons Pepsi 1.5L bhej dein'],['Check price and availability','Aaj Tapal tea ka kya rate hai?']].forEach(([label,prompt])=>$('scenarios').append(btn(label,()=>{setTab('chat');$('message').value=prompt;$('message').focus()},'scenario')));
render();if(isServer)(async()=>{try{config=await api('/api/config');data=await api('/api/state');$('mode').textContent=config.ai?'AI-connected demo':'Server demo';$('voiceHint').textContent=config.voice?'Voice recording and optional transcription':'Voice notes · English · Roman Urdu · Urdu text';render()}catch(e){notice(e.message)}})();
