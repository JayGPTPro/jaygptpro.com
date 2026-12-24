const $=id=>document.getElementById(id)
const logo=a=>'<img class="smallLogo '+a.id+'" src="'+ROOT+'assets/'+a.id+'-icon.webp" alt="">'
const byId=id=>assistants.find(a=>a.id===id)
// Comparison. A row with notes opens to show one note per assistant.
$('comparison').innerHTML='<table><thead><tr><th scope="col"><span class="sr">'+tr('Feature')+'</span></th>'+order.map(id=>{const a=byId(id);return '<th scope="col"><a href="'+id+'/" aria-label="'+a.name+', '+tr('open the guide')+'">'+logo(a)+'<span class="long">'+a.name+'</span><span class="brief">'+a.short.replace(' Bot','')+'</span></a></th>'}).join('')+'</tr></thead>'+
 rows.map((r,i)=>{
  if(r.length===1)return (i?'</tbody>':'')+'<tbody><tr class="group"><th colspan="6" scope="colgroup">'+tr(r[0])+'</th></tr>'
  const notes=r[2].some(c=>c[2]),label='<span class="lab">'+tr(r[0])+(r[1]?'<small>'+tr(r[1])+'</small>':'')+'</span>'
  return '<tr class="'+(r[2][0][0]==='s'?'words ':'')+(main.includes(r[0])?'':'extra')+'"><th scope="row">'+(notes?'<button aria-expanded="false" aria-controls="n'+i+'">'+rowIcon(r[0])+'<span>'+label+'</span></button>':'<span>'+rowIcon(r[0])+label+'</span>')+'</th>'+r[2].map((c,k)=>'<td>'+(r[2][0][0]==='s'?logo(byId(order[k])):'')+'<div class="cellbox c-'+c[0]+'">'+cell(c)+'</div></td>').join('')+'</tr>'+
  (notes?'<tr class="notesrow" id="n'+i+'" hidden><td colspan="6"><ul>'+r[2].map((c,k)=>'<li><b>'+byId(order[k]).short+'</b>'+tr(c[2])+'</li>').join('')+'</ul></td></tr>':'')
 }).join('')+'</tbody></table>'
document.querySelectorAll('#comparison [aria-expanded]').forEach(b=>b.onclick=()=>{const open=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',open);$(b.getAttribute('aria-controls')).hidden=!open})
// The short table opens to the full one
const count=rows.filter(r=>r.length>1).length
function full(on){
 $('comparison').classList.toggle('short',!on)
 $('all').setAttribute('aria-expanded',on)
 $('all').textContent=on?tr('Show fewer'):tr('Show all # features').replace('#',count)
}
full(false)
$('all').onclick=()=>{const on=$('all').getAttribute('aria-expanded')!=='true';full(on);if(!on)$('compare').scrollIntoView()}
$('tools').innerHTML=assistants.map(a=>'<a href="'+a.id+'/">'+art(a.id)+''+logo(a)+'<span>'+logo(a)+'<b>'+a.name+'</b><small>'+(a.price==='Free'?tr('Free'):a.price.replace('/mo',tr('/mo')))+(a.note?', '+tr(a.note).toLowerCase():'')+'</small></span><span class="pick">'+tr(a.pick)+'</span><i>'+tr('Set it up')+'</i></a>').join('')
// Inventory test. The Hebrew twin of this function is HE_TEST in src/he.js. Change both together.
const TEST=({q,r,w,b,demand,balance,target,short,fmt})=>({
 prompt:'I have '+q+' sellable units and sell '+r+' units per day at a steady rate. Replenishment will be sellable after '+w+' full days. I want a safety buffer of '+b+' days. Will I run out before replenishment? How many units will be left, how many sales could I miss and how many extra units would I need today to cover demand plus the buffer? Show the math, suggest one next step and stop. Use only these numbers. Don’t change anything or contact anyone.',
 answer:'<p><b>'+(balance<0?'Stockout before replenishment.':balance===0?'Exactly enough for the wait.':short?'No stockout, but below your buffer.':'No stockout. Your buffer is covered.')+'</b></p>'+
 '<p>Cover = '+fmt(q)+' ÷ '+fmt(r)+' ≈ '+fmt(q/r)+' days.<br>Demand = '+fmt(w)+' × '+fmt(r)+' = '+fmt(demand)+' units.<br>Units left = '+fmt(Math.max(0,balance))+'. Potential missed sales = '+fmt(Math.max(0,-balance))+' units.<br>Buffer = '+fmt(b)+' × '+fmt(r)+' = '+fmt(target)+' units.<br>Extra units needed = '+fmt(short)+'.</p><p>This assumes steady sales and no other shipments. If you already have enough stock, you need zero extra units.</p>'
})
function update(){
 let valid=$('nums').checkValidity()
 $('answer').open=false
 $('answer').hidden=!valid
 document.querySelector('[data-copy="testtext"]').disabled=!valid
 if(!valid){$('testtext').textContent=tr('Enter whole numbers within the limits. Daily sales must be at least one.');return}
 const [q,r,w,b]=['qty','rate','wait','buffer'].map(k=>$(k).valueAsNumber),demand=r*w,balance=q-demand,target=b*r,short=Math.max(0,target-balance)
 const fmt=v=>Number(v.toFixed(3)).toLocaleString('en-US')
 const t=(globalThis.HE_TEST||TEST)({q,r,w,b,demand,balance,target,short,fmt})
 $('testtext').textContent=t.prompt
 $('result').innerHTML=t.answer
}
$('nums').oninput=update
$('nums').onreset=()=>requestAnimationFrame(update)
$('nums').onsubmit=e=>e.preventDefault()
update()
// Old links like /ai-assistants/#duet now have their own page
if(byId(location.hash.slice(1)))location.replace(location.hash.slice(1)+'/'+location.search)

$('testtext').onclick=e=>e.currentTarget.classList.toggle('on')
