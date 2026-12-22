const $=id=>document.getElementById(id)
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const logo=a=>'<img class="smallLogo '+a.id+'" src="assets/'+a.id+'-icon.webp" alt="">'
const outbound=(text,url,cl='')=>'<a href="'+url+'" class="'+cl+'" target="_blank" rel="noopener noreferrer">'+text+'</a>'
const byId=id=>agents.find(a=>a.id===id)
let active=agents[0],currentImage=0
$('comparison').innerHTML='<table><thead><tr><th>AI agent</th><th>When I’d use it</th><th>Access</th><th>What to watch for</th><th><span class="sr">Setup</span></th></tr></thead><tbody>'+agents.map(a=>
 '<tr data-id="'+a.id+'"><th scope="row"><a href="#'+a.id+'">'+logo(a)+'<span>'+a.name+'<small>'+a.maker+'</small></span></a></th>'+
 '<td class="job"><b>'+a.job+'</b><span>'+a.why+'</span></td><td class="cost"><b>'+a.price+'</b><span>'+a.plan+'</span></td><td class="limit">'+a.limit+'</td><td class="read"><a href="#'+a.id+'" aria-label="Open guide for '+a.name+'">'+icon('book')+'Guide</a></td></tr>').join('')+'</tbody></table>'
$('tools').innerHTML=agents.map(a=>'<a href="#'+a.id+'" data-tool="'+a.id+'">'+logo(a)+a.short+'</a>').join('')
$('choices').innerHTML=agents.map(a=>'<a href="#'+a.id+'">'+logo(a)+'<span>'+a.choice+'<b>Try '+a.name+'</b></span></a>').join('')
$('creditsBody').innerHTML='<p>Product screens illustrate the interface. They come from vendor materials and are separate from the example prompts and expected answers in this guide.</p>'+agents.map(a=>'<p><b>'+a.name+'</b><br>'+outbound(a.credit,a.galleryUrl)+'</p>').join('')+'<p>'+outbound('Duet morning brief','https://claude.com/product/claude-duet')+' · '+outbound('Dot character','https://chatgpt.com/dots/')+' · '+outbound('Jay’s photos','https://jaygptpro.com/newsletter/')+'</p><p>App icons are from the linked product listings. Product names and images belong to their respective owners.</p>'
$('picker').onclick=()=>$('choose').showModal()
$('creditLink').onclick=e=>{e.preventDefault();$('credits').showModal()}
document.querySelectorAll('dialog').forEach(d=>{
 d.querySelector('.close').onclick=()=>d.close()
 d.addEventListener('click',e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close()}})
})
function render(a){
 active=a
 document.querySelectorAll('[data-tool]').forEach(t=>{if(t.dataset.tool===a.id)t.setAttribute('aria-current','true');else t.removeAttribute('aria-current')})
 $('detail').innerHTML='<div class="split"><div class="how"><div class="toolname">'+logo(a)+'<strong>'+a.name+'</strong><span>'+a.where+'</span></div><h3>'+a.title+'</h3><p>'+a.lead+'</p>'+
 '<ol>'+a.steps.map(s=>'<li><b>'+s[0]+'</b> '+s[1]+'</li>').join('')+'</ol>'+outbound(a.action,a.start,'direct')+'</div>'+
 '<div class="examples '+(a.id==='dot'?'wide':'')+'"><div id="screen"></div><div class="shotnav">'+a.gallery.map((g,i)=>'<button data-photo="'+i+'">'+g[1]+'</button>').join('')+'</div><p id="phototip"></p><div class="source">'+outbound(a.credit,a.galleryUrl)+'</div></div></div>'+
 '<div class="promptbox"><div class="promptbar"><h3>First prompt for '+a.short+'</h3><button class="copy" data-copy="first">'+icon('docs')+'Copy prompt</button></div><p id="first">'+a.prompt+'</p></div>'+
 '<div class="notes"><div><h4>What to look for</h4><p>'+a.expect+'</p></div><div><h4>What I’d try next</h4><p>'+a.next+'</p></div></div>'+
 (a.id==='instinct'?'<div class="bonus"><div><div class="kicker">U.S. shopping test</div><h3>Would it recommend your product?</h3><p>On December 21, Amazon announced that Instinct can recommend products from its store. It works over iMessage and RCS in the U.S., with no Amazon login needed, and checkout stays on Amazon. This is the shopper’s side. The announcement doesn’t mention Seller Central. Change the prompt to your category, then open each listing and check the details. One answer won’t tell you how Amazon ranks products.</p><p id="buyer">Find three travel mugs on Amazon under $30 with a base under 3 inches wide. Link each listing and show me what supports the size claim. If the base diameter is missing, flag it. Don’t add anything to my cart or buy it.</p><button class="copy" data-copy="buyer">'+icon('docs')+'Copy shopping prompt</button></div><div><a href="assets/instinct-amazon.jpg" target="_blank" rel="noopener"><img src="assets/instinct-amazon.jpg" alt="Instinct showing sunglasses in iMessage and linking to the Amazon app"></a><div class="source">'+outbound('Image: Amazon','https://www.aboutamazon.com/news/retail/amazon-instinct-alexa-for-shopping')+'</div></div></div>':'')+
 '<div class="sources"><b>Sources</b>'+a.links.map(l=>outbound(...l)).join('')+'</div>'
 showPhoto(0)
}
function showPhoto(i){
 currentImage=i
 const g=active.gallery[i]
 $('screen').innerHTML='<button id="enlarge" aria-label="Enlarge '+active.short+' screenshot of '+g[1]+'"><img src="assets/'+g[0]+'" alt="'+g[3]+'"><span>'+icon('zoom')+'</span></button>'
 $('phototip').textContent=g[2]
 document.querySelectorAll('[data-photo]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.photo)===i?'true':'false'))
 $('enlarge').onclick=()=>{largePhoto();$('viewer').showModal()}
}
function largePhoto(){
 const g=active.gallery[currentImage]
 $('viewTitle').textContent=active.name+'  /  '+g[1]
 $('large').innerHTML='<img src="assets/'+g[0]+'" alt="'+g[3]+'">'
 $('caption').textContent=g[2]
 $('viewactions').innerHTML='<button data-rotate="-1">Previous</button><span>'+(currentImage+1)+' of '+active.gallery.length+'</span><button data-rotate="1">Next</button>'
}
function rotate(n){showPhoto((currentImage+n+active.gallery.length)%active.gallery.length);largePhoto()}
$('viewer').addEventListener('close',()=>$('enlarge').focus({preventScroll:true}))
$('viewer').onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft')rotate(e.key==='ArrowRight'?1:-1)}
function openGuide(a,focus=false){
 render(a)
 $('guides').scrollIntoView({block:'start'})
 if(focus)document.querySelector('[data-tool="'+a.id+'"]').focus({preventScroll:true})
}
function route(){
 const id=location.hash.slice(1),a=byId(id)
 if(a)openGuide(a)
 else if($(id))$(id).scrollIntoView()
 else if(!id)window.scrollTo(0,0)
}
let notifyTimer
async function copy(id){
 let node=$(id),txt=node.textContent,ok=false
 try{await navigator.clipboard.writeText(txt);ok=true}catch{
 const sel=window.getSelection(),range=document.createRange()
 range.selectNodeContents(node);sel.removeAllRanges();sel.addRange(range)
 try{ok=document.execCommand('copy')}catch{}
 if(ok)sel.removeAllRanges()
 }
 $('feedback').textContent=ok?'Prompt copied':'Text selected. Use Copy on your device.'
 $('feedback').classList.add('on');clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>$('feedback').classList.remove('on'),2500)
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button,a,tr[data-id]')
 if(!b)return
 if(b.hasAttribute('data-photo'))showPhoto(+b.dataset.photo)
 if(b.hasAttribute('data-rotate')){rotate(+b.dataset.rotate);$('viewactions').querySelector('[data-rotate="'+b.dataset.rotate+'"]').focus()}
 if(b.hasAttribute('data-copy'))copy(b.dataset.copy)
 if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return
 const id=b.dataset.id||((b.getAttribute('href')||'').startsWith('#')?b.hash.slice(1):'')
 if(!byId(id))return
 e.preventDefault()
 if($('choose').open)$('choose').close()
 if(location.hash!=='#'+id)history.pushState(null,'','#'+id)
 openGuide(byId(id),e.detail===0)
})
window.addEventListener('hashchange',route)
function update(){
 let valid=$('nums').checkValidity()
 $('answer').open=false
 $('answer').hidden=!valid
 document.querySelector('[data-copy="testtext"]').disabled=!valid
 if(!valid){$('testtext').textContent='Enter whole numbers within the limits. Daily sales must be at least one.';return}
 const [q,r,w,b]=['qty','rate','wait','buffer'].map(k=>$(k).valueAsNumber),demand=r*w,balance=q-demand,target=b*r,short=Math.max(0,target-balance)
 const fmt=v=>Number(v.toFixed(3)).toLocaleString('en-US')
 $('testtext').textContent='I have '+q+' sellable units and sell '+r+' units per day at a steady rate. Replenishment will be sellable after '+w+' full days. I want a safety buffer of '+b+' days. Will I run out before replenishment? How many units will be left, how many sales could I miss and how many extra units would I need today to cover demand plus the buffer? Show the math, suggest one next step and stop. Use only these numbers. Don’t change anything or contact anyone.'
 $('result').innerHTML='<p><b>'+(balance<0?'Stockout before replenishment.':balance===0?'Exactly enough for the wait.':short?'No stockout, but below your buffer.':'No stockout. Your buffer is covered.')+'</b></p>'+
 '<p>Cover = '+fmt(q)+' ÷ '+fmt(r)+' ≈ '+fmt(q/r)+' days.<br>Demand = '+fmt(w)+' × '+fmt(r)+' = '+fmt(demand)+' units.<br>Units left = '+fmt(Math.max(0,balance))+'. Potential missed sales = '+fmt(Math.max(0,-balance))+' units.<br>Buffer = '+fmt(b)+' × '+fmt(r)+' = '+fmt(target)+' units.<br>Extra units needed = '+fmt(short)+'.</p><p>Assumes constant demand and no other receipts. Extra units needed can’t fall below zero.</p>'
}
$('nums').oninput=update
$('nums').onreset=()=>requestAnimationFrame(update)
$('nums').onsubmit=e=>e.preventDefault()
render(byId(location.hash.slice(1))||active)
update()
if(location.hash)requestAnimationFrame(route)
