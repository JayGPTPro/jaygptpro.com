// The interview. Pick a job and all five assistants answer with the data from compare.js.
(()=>{
const jobs=['Messages you first','Repeating tasks','Email and calendar','WhatsApp','Slack','Talk to it out loud','Calls businesses for you','Buys things with your OK']
const el=document.getElementById('jobs'),word={y:'Yes',n:'No',u:'Couldn\u2019t confirm'}
el.innerHTML='<h3>'+tr('Give them a job')+'</h3><p>'+tr('Pick one and see which of the five can do it.')+'</p><div class="jobrow">'+jobs.map(j=>'<button type="button" aria-pressed="false" data-job="'+j+'">'+rowIcon(j)+'<span>'+tr(j)+'</span></button>').join('')+'</div><ul class="faces" aria-live="polite"></ul>'
const list=el.querySelector('.faces'),buttons=[...el.querySelectorAll('[data-job]')]
function show(job){
 buttons.forEach(b=>b.setAttribute('aria-pressed',b.dataset.job===job))
 const cells=rows.find(r=>r[0]===job)[2]
 list.innerHTML=order.map((id,i)=>{const c=cells[i],a=assistants.find(x=>x.id===id)
  return '<li><img src="'+ROOT+'assets/face-'+id+'.webp" width="400" height="400" alt=""><b>'+a.name+'</b><strong class="c-'+c[0]+'">'+tr(word[c[0]]||c[1])+'</strong><p>'+tr(c[2])+'</p></li>'}).join('')
}
buttons.forEach(b=>b.onclick=()=>show(b.dataset.job))
show(jobs[0])
})()
