const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),E=require('./engine');
test('standalone interface: clarification, quantity, confirmation and PDF generation',async()=>{
 class Node{
  constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.classList={toggle(){},add(){},remove(){}};this.value='';this.textContent='';this.disabled=false;this.scrollHeight=0;}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=children}
  setAttribute(){}
  focus(){}
  click(){this.onclick?.()}
 }
 const ids='mode messages chatControls toolview pageTitle subtitle chatControls draft lineCount total draftNote confirm cancel message reset notice voiceHint attach mic file compose scenarios'.split(' ');
 const nodes=Object.fromEntries(ids.map(id=>[id,new Node('div')]));
 let pdfBlob,link;
 const document={documentElement:{dataset:{}},getElementById:id=>nodes[id],querySelectorAll:()=>[],createElement:tag=>tag==='a'?(link=new Node(tag)):new Node(tag)};
 const context={document,window:{OrderSpeak:E},location:{protocol:'file:'},Intl,Blob,URL:{createObjectURL(blob){pdfBlob=blob;return 'blob:test'},revokeObjectURL(){}},setTimeout:fn=>fn(),console};
 vm.createContext(context);vm.runInContext(fs.readFileSync(__dirname+'/ui.js','utf8'),context);
 const flush=()=>new Promise(r=>setImmediate(r));
 nodes.message.value='2 cartons Dalda oil aur 5 packets cheeni';nodes.compose.onsubmit({preventDefault(){}});await flush();
 const all=(n)=>[n,...n.children.flatMap(all)];
 const pick=all(nodes.messages).find(n=>n.tagName==='button'&&n.textContent==='Dalda Cooking Oil · 1 L');
 assert.ok(pick);pick.click();await flush();
 assert.equal(nodes.total.textContent,'Rs. 7,870');assert.equal(nodes.confirm.disabled,false);
 nodes.confirm.click();await flush();
 assert.equal(nodes.total.textContent,'Rs. 0');
 const invoice=all(nodes.messages).find(n=>n.tagName==='button'&&n.textContent==='Download invoice');
 assert.ok(invoice);invoice.click();
 assert.equal(link.download,'OS-1002-invoice.pdf');
 const pdf=await pdfBlob.text();assert.match(pdf,/%PDF-1.4/);assert.match(pdf,/TOTAL: PKR 7870/);
 fs.writeFileSync(require('node:path').join(require('node:os').tmpdir(),'orderspeak-ui-test.pdf'),pdf);
});
