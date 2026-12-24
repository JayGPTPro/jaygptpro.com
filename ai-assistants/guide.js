const $=id=>document.getElementById(id)
const logo=a=>'<img class="smallLogo '+a.id+'" src="'+ROOT+'assets/'+a.id+'-icon.webp" alt="">'
const byId=id=>assistants.find(a=>a.id===id)
// Comparison. A row with notes opens to show one note per assistant. On a phone the row of full sentences is a list, and each line says whose it is (.who).
$('comparison').innerHTML='<table><thead><tr><th scope="col"><span class="sr">'+tr('Feature')+'</span></th>'+order.map(id=>{const a=byId(id);return '<th scope="col"><a href="'+id+'/" aria-label="'+a.name+', '+tr('open the guide')+'">'+logo(a)+'<span class="long">'+a.name+'</span><span class="brief">'+a.short.replace(' Bot','')+'</span></a></th>'}).join('')+'</tr></thead><tbody>'+
 rows.map((r,i)=>{
  const notes=r[2].some(c=>c[2]),label='<span class="lab">'+tr(r[0])+(r[1]?'<small>'+tr(r[1])+'</small>':'')+'</span>'
  return '<tr'+(r[2].some(c=>c[0]==='s'&&c[1].length>30)?' class="words"':'')+'><th scope="row">'+(notes?'<button aria-expanded="false" aria-controls="n'+i+'">'+rowIcon(r[0])+'<span>'+label+'</span></button>':'<span>'+rowIcon(r[0])+label+'</span>')+'</th>'+r[2].map((c,k)=>'<td>'+(c[0]==='s'?'<span class="who">'+logo(byId(order[k]))+byId(order[k]).short.replace(' Bot','')+'</span>':'')+'<div class="cellbox c-'+c[0]+'">'+cell(c)+'</div></td>').join('')+'</tr>'+
  (notes?'<tr class="notesrow" id="n'+i+'" hidden><td colspan="6"><ul>'+r[2].map((c,k)=>'<li><b>'+byId(order[k]).short+'</b>'+tr(c[2])+'</li>').join('')+'</ul></td></tr>':'')
 }).join('')+'</tbody></table>'
document.querySelectorAll('#comparison [aria-expanded]').forEach(b=>b.onclick=()=>{const open=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',open);$(b.getAttribute('aria-controls')).hidden=!open})
$('tools').innerHTML=assistants.map(a=>'<a href="'+a.id+'/">'+art(a.id)+''+logo(a)+'<span>'+logo(a)+'<b>'+a.name+'</b><small>'+(a.price==='Free'?tr('Free'):a.price.replace('/mo',tr('/mo')))+(a.note?', '+tr(a.note).toLowerCase():'')+'</small></span><span class="pick">'+tr(a.pick)+'</span><i>'+tr('Set it up')+'</i></a>').join('')
// Old links like /ai-assistants/#duet now have their own page
if(byId(location.hash.slice(1)))location.replace(location.hash.slice(1)+'/'+location.search)

