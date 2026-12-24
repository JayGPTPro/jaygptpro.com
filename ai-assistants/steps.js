const tr=s=>(globalThis.HE||{})[s]||s
// Setup guide: shows one step at a time. Without JavaScript all the steps stay open on the page.
const $=id=>document.getElementById(id),steps=[...document.querySelectorAll('.step')],rail=[...document.querySelectorAll('.rail a')]
let at=0
document.body.classList.add('js')
function show(i,move){
 at=Math.max(0,Math.min(steps.length-1,i))
 steps.forEach((s,k)=>s.classList.toggle('on',k===at))
 rail.forEach((a,k)=>{k===at?a.setAttribute('aria-current','step'):a.removeAttribute('aria-current');a.classList.toggle('done',k<at)})
 const last=at===steps.length-1
 $('back').hidden=!at
 $('next').lastChild.textContent=tr(last?'Back to the comparison':'Next')
 if(move){
  const y=document.querySelector('.rail').getBoundingClientRect().top+scrollY-12
  if(scrollY>y||move==='jump')scrollTo(0,y)
  steps[at].querySelector('h2').focus({preventScroll:true})
 }
}
const go=i=>{history.pushState(null,'','#step-'+(i+1));show(i,true)}
$('back').onclick=()=>go(at-1)
$('next').onclick=()=>{if(at===steps.length-1)location.href='../#compare';else go(at+1)}
rail.forEach((a,i)=>a.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();go(i)})
const fromHash=()=>{const m=location.hash.match(/^#step-(\d)$/);return m?m[1]-1:0}
addEventListener('popstate',()=>show(fromHash(),true))
show(fromHash())
document.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>{const i=b.querySelector('img');$('large').innerHTML='<img src="'+i.getAttribute('src')+'" alt="'+i.alt+'">';$('viewer').showModal()})
$('viewer').onclick=e=>{if(e.target===$('viewer')||e.target.closest('.close'))$('viewer').close()}
