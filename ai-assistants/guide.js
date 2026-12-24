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
// Old links like /ai-assistants/#duet now have their own page
if(byId(location.hash.slice(1)))location.replace(location.hash.slice(1)+'/'+location.search)

