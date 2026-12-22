const $=id=>document.getElementById(id)
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const logo=a=>'<img class="smallLogo '+a.id+'" src="assets/'+a.id+'-icon.webp" alt="">'
const outbound=(text,url,cl='')=>'<a href="'+url+'" class="'+cl+'" target="_blank" rel="noopener noreferrer">'+text+'</a>'
const byId=id=>assistants.find(a=>a.id===id)
let active=assistants[0],currentImage=0
$('comparison').innerHTML='<table><thead><tr><th>Assistant</th><th>When I’d use it</th><th>Access</th><th>What to watch for</th><th><span class="sr">Setup</span></th></tr></thead><tbody>'+assistants.map(a=>
 '<tr data-id="'+a.id+'"><th scope="row"><a href="#'+a.id+'">'+logo(a)+'<span>'+a.name+'<small>'+a.maker+'</small></span></a></th>'+
 '<td class="job"><b>'+a.job+'</b><span>'+a.why+'</span></td><td class="cost"><b>'+a.price+'</b><span>'+a.plan+'</span></td><td class="limit">'+a.limit+'</td><td class="read"><a href="#'+a.id+'" aria-label="Open guide for '+a.name+'">'+icon('book')+'Guide</a></td></tr>').join('')+'</tbody></table>'
$('tools').innerHTML=assistants.map(a=>'<a href="#'+a.id+'" data-tool="'+a.id+'">'+logo(a)+a.short+'</a>').join('')
$('creditsBody').innerHTML='<p>Product screens illustrate the interface. They come from vendor materials and are separate from the example prompts and expected answers in this guide.</p>'+assistants.map(a=>'<p><b>'+a.name+'</b><br>'+outbound(a.credit,a.galleryUrl)+'</p>').join('')+'<p>'+outbound('Duet morning brief','https://claude.com/product/claude-duet')+' · '+outbound('Dot activity and permissions','https://openai.com/index/bringing-dots-to-more-people-in-chatgpt/')+' · '+outbound('Jay’s photos','https://jaygptpro.com/newsletter/')+'</p><p>App icons are from the linked product listings. Product names and images belong to their respective owners.</p>'
// Full comparison: five columns on a wide screen, two at a time on a phone
$('matrix').innerHTML='<table><thead><tr><th><span class="sr">Feature</span></th>'+order.map((id,i)=>'<th scope="col" data-col="'+i+'">'+logo(byId(id))+byId(id).name+'</th>').join('')+'</tr></thead>'+matrix.map(g=>
 '<tbody><tr class="group"><th colspan="6" scope="colgroup">'+g[0]+'</th></tr>'+g[1].map(r=>'<tr><th scope="row">'+r[0]+'</th>'+r.slice(1).map((c,i)=>
 '<td data-col="'+i+'">'+(c[0]?'<b class="mark '+c[0]+'">'+statusText[c[0]]+'</b>':'')+(c[1]?'<span>'+c[1]+'</span>':'')+'</td>').join('')+'</tr>').join('')+'</tbody>').join('')+'</table>'
const pair=['left','right'].map($)
pair.forEach((p,k)=>{
 p.innerHTML=order.map((id,i)=>'<option value="'+i+'">'+byId(id).name+'</option>').join('');p.value=k
 p.onchange=()=>{if(pair[0].value===pair[1].value)pair[1-k].value=(+p.value+1)%5;showPair()}
})
function showPair(){document.querySelectorAll('[data-col]').forEach(c=>c.classList.toggle('off',!pair.some(p=>p.value===c.dataset.col)))}
showPair()
// Questionnaire
let answers={},at=0
function ask(){
 const q=questions[at],picked=answers[q.id]||[]
 $('step').textContent='Question '+(at+1)+' of '+questions.length
 $('quiz').innerHTML='<form><fieldset><legend id="pickTitle" tabindex="-1">'+q.title+'</legend><p>'+q.hint+'</p>'+q.options.map(o=>'<label><input type="'+(q.multi?'checkbox':'radio')+'" name="q" value="'+o[0]+'"'+(picked.includes(o[0])?' checked':'')+'>'+o[1]+'</label>').join('')+'</fieldset><div class="quiznav">'+(at?'<button type="button" class="secondary" data-back>Back</button>':'')+'<button class="primary">'+(at===questions.length-1?'See my match':'Next')+'</button></div></form>'
 const form=$('quiz').firstChild,next=form.querySelector('.primary'),read=()=>[...form.querySelectorAll('input:checked')].map(i=>i.value)
 const sync=()=>{answers[q.id]=read();next.disabled=!answers[q.id].length;if(q.max)form.querySelectorAll('input').forEach(i=>i.disabled=!i.checked&&answers[q.id].length>=q.max)}
 form.onchange=e=>{
  if(q.id==='have')form.querySelectorAll('input').forEach(i=>{if(i!==e.target&&e.target.checked&&(e.target.value==='none'||i.value==='none'))i.checked=false})
  sync()
 }
 form.onsubmit=e=>{e.preventDefault();at++;at<questions.length?ask():match();$('pickTitle').focus()}
 if(at)form.querySelector('[data-back]').onclick=()=>{at--;ask();$('pickTitle').focus()}
 sync()
}
const because=r=>r.why.length?'I’d pick it because '+[...new Set(r.why)].slice(0,2).join(' and ')+'.':'It’s the next closest match to your answers.'
const access={duet:'Check that Duet is available in your country first.',dot:'If you have Plus and don’t see it yet, the rollout may not have reached you.',grok:'Check that your X plan is Premium or higher.',muse:'Meta calls it limited testing, so check that you can get in.',instinct:'You may land on a waitlist.'}
function match(){
 const ranked=score(answers),one=ranked[0],two=ranked[1],tie=one.points===two.points
 const block=(r,label,cl)=>{const a=byId(r.id);return '<div class="match"><p>'+label+'</p><h3>'+logo(a)+a.name+'</h3><p>'+because(r)+' '+access[r.id]+'</p><a class="'+cl+'" href="#'+a.id+'">Open the '+a.short+' guide</a></div>'}
 $('step').textContent='Your match'
 $('quiz').innerHTML='<h2 id="pickTitle" tabindex="-1">Start with '+byId(one.id).name+'</h2>'+block(one,tie?'Tied for first':'Best match','primary')+block(two,tie?'Tied for first':'Also worth a look','secondary')+
 '<details><summary>How this was scored</summary><p>Each answer adds points to the assistants that fit it. A plan you already pay for adds 3. A feature adds 1 to 3. If there’s a tie, the lower starting price goes first, then alphabetical order.</p><ul>'+ranked.map(r=>'<li>'+byId(r.id).name+'<b>'+r.points+'</b></li>').join('')+'</ul></details><button type="button" class="txtlink" id="again">Start over</button>'
 $('again').onclick=()=>{answers={};at=0;ask();$('pickTitle').focus()}
}
$('picker').onclick=()=>{answers={};at=0;ask();$('choose').showModal()}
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
 '<div class="examples '+(a.id==='dot'?'wide':'')+'"><div id="screen"></div><div class="shotnav">'+a.gallery.map((g,i)=>'<button data-photo="'+i+'">'+g[1]+'</button>').join('')+'</div><p id="phototip"></p><div class="source" id="photocredit"></div></div></div>'+
 '<div class="ahead"><h3>What It Can Do Before You Ask</h3><dl><div><dt>On its own</dt><dd>'+a.before.self+'</dd></div><div><dt>On a schedule</dt><dd>'+a.before.plan+'</dd></div><div><dt>When it needs your OK</dt><dd>'+a.before.act+'</dd></div></dl><div class="source">'+outbound('Source: '+a.before.link[0],a.before.link[1])+'</div></div>'+
 '<div class="promptbox"><div class="promptbar"><h3>First prompt for '+a.short+'</h3><button class="copy" data-copy="first">'+icon('docs')+'Copy prompt</button></div><p id="first">'+a.prompt+'</p></div>'+
 '<div class="notes"><div><h4>What to look for</h4><p>'+a.expect+'</p></div><div><h4>What I’d try next</h4><p>'+a.next+'</p></div></div>'+
 (a.id==='instinct'?'<div class="bonus"><div><h3>Would it recommend your product?</h3><p>On December 21, Amazon announced that Instinct can recommend products from its store. It works over iMessage and RCS in the U.S., with no Amazon login needed, and checkout stays on Amazon. This feature is for shoppers, and the announcement doesn’t mention Seller Central. As a seller, I’d try the prompt below with my own category, then open each listing and check the details. One answer won’t tell you how Amazon ranks products.</p><p id="buyer">Find three travel mugs on Amazon under $30 with a base under 3 inches wide. Link each listing and show me what supports the size claim. If the base diameter is missing, flag it. Don’t add anything to my cart or buy it.</p><button class="copy" data-copy="buyer">'+icon('docs')+'Copy shopping prompt</button></div><div><a href="assets/instinct-amazon.jpg" target="_blank" rel="noopener"><img src="assets/instinct-amazon.jpg" alt="Instinct showing sunglasses in iMessage and linking to the Amazon app"></a><div class="source">'+outbound('Image: Amazon','https://www.aboutamazon.com/news/retail/amazon-instinct-alexa-for-shopping')+'</div></div></div>':'')+
 '<div class="sources"><b>Sources</b>'+a.links.map(l=>outbound(...l)).join('')+'</div>'
 showPhoto(0)
}
function showPhoto(i){
 currentImage=i
 const g=active.gallery[i]
 $('screen').innerHTML='<button id="enlarge" aria-label="Enlarge '+active.short+' screenshot of '+g[1]+'"><img src="assets/'+g[0]+'" alt="'+g[3]+'"><span>'+icon('zoom')+'</span></button>'
 $('phototip').textContent=g[2]
 $('photocredit').innerHTML=outbound(...(g[4]||[active.credit,active.galleryUrl]))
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
 '<p>Cover = '+fmt(q)+' ÷ '+fmt(r)+' ≈ '+fmt(q/r)+' days.<br>Demand = '+fmt(w)+' × '+fmt(r)+' = '+fmt(demand)+' units.<br>Units left = '+fmt(Math.max(0,balance))+'. Potential missed sales = '+fmt(Math.max(0,-balance))+' units.<br>Buffer = '+fmt(b)+' × '+fmt(r)+' = '+fmt(target)+' units.<br>Extra units needed = '+fmt(short)+'.</p><p>This assumes steady sales and no other shipments. If you already have enough stock, you need zero extra units.</p>'
}
$('nums').oninput=update
$('nums').onreset=()=>requestAnimationFrame(update)
$('nums').onsubmit=e=>e.preventDefault()
render(byId(location.hash.slice(1))||active)
update()
if(location.hash)requestAnimationFrame(route)
