// Detailed comparison and questionnaire. Checked against official pages on December 22, 2026.
// Cell = [status, note]. y Yes, l Limited, p Depends on plan, u Not verified, n No (only when the vendor says so), '' plain text.
const statusText={y:'Yes',l:'Limited',p:'Depends on plan',u:'Not verified',n:'No'}
const order=['duet','dot','grok','muse','instinct']
const matrix=[
['The basics',[
 ['Company',['','Anthropic'],['','OpenAI'],['','SpaceXSI'],['','Meta'],['','Spear Street Technology']],
 ['Starting price',['','$20/mo with Claude Pro'],['','$20/mo with ChatGPT Plus'],['','$30/mo with X Premium'],['','Free. Paid plans are $20 and $100/mo'],['','Free for now']],
 ['Free access or trial',['p','You need Pro or higher. I didn’t find a trial.'],['p','You need Plus or higher. I didn’t find a trial.'],['l','Some accounts see Start trial: a usage credit with a 7-day window.'],['y','Free, with a usage limit.'],['y','No charge right now. The terms say fees may come later.']],
 ['Availability',['l','153 countries. Not the UK, Switzerland or the EEA. 18+.'],['l','OpenAI’s help page says the Plus rollout is gradual. 18+.'],['u','I couldn’t confirm a country list.'],['l','Limited testing, and not in every location. 18+.'],['l','You may land on a waitlist. I couldn’t confirm a country list.']],
 ['Platforms',['','Web, iPhone, Android, Mac with Apple silicon'],['','Web and desktop, iPhone, Android'],['','Mac, Windows, Linux, iPhone, Android'],['','Web, iPhone, Android, WhatsApp'],['','iPhone, Android, text messages']]
]],
['How you talk to it',[
 ['Voice conversations',['y','Voice messages, plus voice calls in the Mac app.'],['y','Voice calls inside the ChatGPT app.'],['y','Voice chat with one Bot at a time.'],['l','Voice mode is only in some countries.'],['y','You can call it or send a voice note.']],
 ['Phone calls to other people',['n','Anthropic says it doesn’t make them.'],['u','It can’t call you at launch. I couldn’t confirm calls to businesses.'],['l','In the U.S., Canada and the UK.'],['p','Power allows 10 a day. Maximum allows 20.'],['l','Its site says it can use a phone. The details aren’t published.']],
 ['Other ways to message it',['l','Its own apps. The Slack connector has limited features.'],['y','Its own email address and Slack. Texting is a beta for some Pro users.'],['y','Slack and email. X Chat on eligible plans.'],['y','WhatsApp.'],['y','iMessage, texts, RCS, Signal and Telegram.']]
]],
['What it does on its own',[
 ['Proactive suggestions',['y','Sends a morning brief and follows up on threads that went quiet.'],['y','Suggests ways to help and reaches out with important updates.'],['l','Your main Bot can check in and offer to take on work.'],['y','The Ideas tab suggests tasks it could take on.'],['l','Its examples include a flight delay and a school form.']],
 ['Background work',['y','Checks your connected apps every few hours.'],['y','Works on its own cloud computer.'],['y','Keeps going with your laptop closed.'],['y','Keeps going after you close the app.'],['l','Its examples show it watching email and flights, with few details on how it works.']],
 ['Scheduled routines',['y','Ask for one in chat.'],['y','You’ll find them under Scheduled.'],['y','Runs at a set time or when something happens, like a new email.'],['y','Reminders and scheduled tasks are under Upcoming.'],['l','Reminders, including by location. I couldn’t confirm recurring tasks.']],
 ['Approval controls',['y','Approval cards and rules. Routines won’t always ask first.'],['y','Your own rules. Every purchase needs your OK.'],['y','Allow once, Always allow or Deny.'],['y','Set it for each connector and for websites.'],['l','Says it checks before purchases and sensitive actions. No settings documented.']]
]],
['What it connects to',[
 ['Email and calendar',['y','Gmail and Google Calendar.'],['y','Google, Microsoft or iCloud.'],['y','Gmail, Google Calendar and Outlook.'],['y','Gmail and Google Calendar.'],['y','Gmail and Google Calendar.']],
 ['Other apps',['y','Slack, QuickBooks, HubSpot and more.'],['y','Slack, Google Drive and more.'],['y','Google Sheets, Notion, Stripe and more.'],['y','Instagram, Meta Business Manager, OpenTable and more.'],['l','Docs and contacts.']],
 ['Its own cloud computer',['y',''],['y',''],['y','One computer, shared by all your Bots.'],['u',''],['u','']],
 ['Using websites',['y','Has its own browser. On a Mac it can use your Chrome, with permission.'],['p','A cloud browser on supported plans and regions.'],['y','You can watch and take over. Some sites block it.'],['y','A built-in browser, plus a Chrome extension.'],['y','Can use websites for you.']]
]],
['Making it yours',[
 ['Memory',['y','Remembers across conversations. All channels share it.'],['y','Uses your ChatGPT memories and makes its own.'],['y','Ask what it remembers, then correct or delete it.'],['y','Shared between your main chat and side chats.'],['l','Uses past context. I didn’t find memory controls.']],
 ['Customization',['l','Rules and instructions. I couldn’t confirm a name or personality setting.'],['y','Name, character and instructions.'],['y','Name, picture, role and ready-made templates.'],['y','Name, personality, avatar and voice.'],['u','']],
 ['Usage limits',['','Background work counts toward your weekly Claude limit.'],['','A daily limit. It’s temporarily higher and may go down.'],['','One weekly limit, shared with your other Grok apps.'],['','A cap on the free plan. Weekly limits on paid plans.'],['u','I didn’t find published limits.']]
]],
['My take',[
 ['Biggest advantage',['','A separate channel for every role in the business'],['','It lives inside ChatGPT, where your projects may already be'],['','Follows public conversations on X and Reddit'],['','You can start free'],['','You can text it like a person']],
 ['Biggest limitation',['','Heavy background work can use up your weekly limit'],['','The daily limit may go down'],['','The highest starting price of the five'],['','You may not have access yet'],['','The least public documentation of the five']],
 ['Who I’d recommend it to',['','Sellers who want one assistant with a channel for each role'],['','Sellers who already run projects in ChatGPT'],['','Brands that want to know what people say about them'],['','Anyone who wants to try this without paying'],['','People who’d rather text than open another app']]
]]
]
// Questionnaire. Points are fixed and shown to the reader. Nothing here favors one product by default.
const questions=[
 {id:'have',title:'Which of these do you already pay for?',hint:'Choose all that apply.',multi:true,options:[
  ['claude','Claude Pro or higher',{duet:3},'you already pay for Claude'],
  ['chatgpt','ChatGPT Plus or higher',{dot:3},'you already pay for ChatGPT'],
  ['x','X Premium or higher',{grok:3},'you already pay for X Premium'],
  ['none','None of these',{muse:1,instinct:1},'you can start for free']]},
 {id:'use',title:'What would you use it for?',hint:'Choose one.',options:[
  ['biz','My business',{duet:1,dot:1,grok:1,muse:1},'it connects to business apps'],
  ['me','My personal life',{muse:1,instinct:1},'many of its own examples are everyday personal tasks'],
  ['both','Both',{},'']]},
 {id:'need',title:'What matters most to you?',hint:'Choose up to two.',multi:true,max:2,options:[
  ['watch','Watching my email and calendar',{duet:2,dot:2,muse:2,instinct:2,grok:1},'it can keep an eye on your email and calendar'],
  ['social','Tracking what people say on X and Reddit',{grok:3},'it can follow public conversations on X and Reddit'],
  ['roles','A separate space for each role',{duet:2,grok:2,muse:1},'you can keep each role in its own space'],
  ['projects','Longer projects with files',{duet:2,dot:2,grok:2},'it has its own cloud computer for longer work'],
  ['calls','Making phone calls for me',{grok:2,muse:2,instinct:1},'its maker says it can make or use phone calls'],
  ['free','Starting for free',{muse:3,instinct:2},'you can start for free']]},
 {id:'where',title:'Where would you rather talk to it?',hint:'Choose one.',options:[
  ['any','In an app, on my phone or computer',{},''],
  ['text','In my text messages',{instinct:3},'it works over text messages'],
  ['wa','In WhatsApp',{muse:3},'it works in WhatsApp'],
  ['slack','In Slack',{grok:2,dot:2},'you can message it from Slack']]}
]
// Ties go to the lower starting price, then alphabetical order.
const tieOrder=['muse','instinct','dot','duet','grok']
function score(answers){
 const total=Object.fromEntries(order.map(i=>[i,{points:0,why:[]}]))
 questions.forEach(q=>(answers[q.id]||[]).forEach(v=>{
  const o=q.options.find(x=>x[0]===v)
  Object.entries(o[2]).forEach(([id,n])=>{total[id].points+=n;total[id].why.push([n,o[3]])})
 }))
 return tieOrder.map(id=>({id,points:total[id].points,why:total[id].why.sort((a,b)=>b[0]-a[0]).map(w=>w[1])})).sort((a,b)=>b.points-a.points)
}
