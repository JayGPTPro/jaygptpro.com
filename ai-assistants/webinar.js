// Webinar invitation, English main page only. The dates, the title and the WhatsApp link come from /webinar/webinar.json.
// Once the last session is over, or if the file doesn't load, the page keeps its newsletter section and nothing pops up.
(async()=>{
 const PAGE='https://jaygptpro.com/webinar/',KEY='webinar-invite',NY='America/New_York'
 let W
 try{const r=await fetch('../webinar/webinar.json',{cache:'no-cache'});if(!r.ok)return;W=await r.json()}catch{return}
 const open=(W.sessions||[]).filter(s=>!s.code&&+new Date(s.start)+W.minutes*6e4>Date.now())
 if(!open.length)return
 const el=(tag,cls,...kids)=>{const e=document.createElement(tag);if(cls)e.className=cls;e.append(...kids);return e}
 const fmt=(s,o)=>new Intl.DateTimeFormat('en-US',{...o,timeZone:NY}).format(new Date(s.start))
 const dates=()=>el('ul','when',...open.map(s=>el('li','',
  el('b','',fmt(s,{weekday:'long',month:'long',day:'numeric'})),
  fmt(s,{hour:'numeric',minute:'2-digit'}).replace(':00','').replace(/\s/,'\u00a0')+'\u00a0ET')))
 // The name of the campaign includes the month, so sign-ups from different webinars stay apart.
 const link=(place,text)=>{
  const a=el('a','primary',text),q=new URLSearchParams({utm_source:'ai-assistants',utm_medium:'website',utm_campaign:'webinar-'+W.sessions[0].start.slice(0,7),utm_content:place})
  a.href=PAGE+'?'+q;a.target='_blank';a.rel='noopener'
  a.addEventListener('click',()=>{remember();pop?.remove()})
  return a
 }
 let kept=false
 const seen=()=>{try{return kept||!!localStorage.getItem(KEY)}catch{return kept}}
 const remember=()=>{kept=true;try{localStorage.setItem(KEY,W.sessions[0].start)}catch{}}

 // 1. The chess section at the end invites to the webinar instead of the newsletter.
 let pop
 const team=document.getElementById('team'),side=team.querySelector('.copyside'),soon=side.querySelector('.tease+p'),news=side.querySelector('.primary')
 const go=link('chess-section','Join the Free Webinar');go.prepend(news.querySelector('svg').cloneNode(true))
 const actions=el('div','actions',go)
 if(/^https:\/\/chat\.whatsapp\.com\/\w+/.test(W.whatsapp||'')){
  const wa=el('a','secondary','Join Our WhatsApp Group');wa.href=W.whatsapp;wa.target='_blank';wa.rel='noopener noreferrer';actions.append(wa)
 }
 soon.replaceChildren('I’ll show you how in my free live webinar: ',el('b','',W.title),'. '+W.minutes+' minutes on Zoom.')
 news.replaceWith(dates(),actions)

 // 2. A small card, once per visitor, after the comparison table was read. It never covers the page or the chess section.
 if(seen())return
 const table=document.getElementById('comparison'),start=Date.now()
 function check(){
  const y=innerHeight,end=team.getBoundingClientRect().top<y
  if(pop){pop.classList.toggle('away',end);return}
  if(end||Date.now()-start<8000||table.getBoundingClientRect().bottom>y*.9)return
  if(seen()){removeEventListener('scroll',check);return}
  const x=el('button','close');x.type='button';x.setAttribute('aria-label','Close');x.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>'
  const title=el('h2','',W.title);title.id='invite-title'
  pop=el('aside','invite',x,el('p','kick','Free Live Webinar with Jay'),title,dates(),link('popup','Join the Free Webinar'))
  pop.setAttribute('aria-labelledby','invite-title')
  const shut=()=>{pop.remove();removeEventListener('scroll',check);removeEventListener('keydown',esc)},esc=e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))shut()}
  x.onclick=shut;addEventListener('keydown',esc)
  document.body.append(pop);remember()
 }
 addEventListener('scroll',check,{passive:true})
})()
