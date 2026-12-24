// Copy buttons, on the main page and in the setup guides.
let notifyTimer
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-copy]')
 if(!b)return
 const node=document.getElementById(b.dataset.copy),box=document.getElementById('feedback'),sel=getSelection()
 let ok=false
 try{await navigator.clipboard.writeText(node.textContent);ok=true}catch{
  const range=document.createRange();range.selectNodeContents(node);sel.removeAllRanges();sel.addRange(range)
  try{ok=document.execCommand('copy')}catch{}
  if(ok)sel.removeAllRanges()
 }
 {const say=ok?'Prompt copied':'Text selected. Use Copy on your device.';box.textContent=(globalThis.HE||{})[say]||say}
 box.classList.add('on');clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>box.classList.remove('on'),2500)
})
