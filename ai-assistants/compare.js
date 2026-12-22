// Detailed comparison and questionnaire. Checked against official pages on December 22, 2026.
// Cell = [status, note]. y Yes, l Limited, p Depends on plan, u Not verified, n No (only when the vendor says so), '' plain text.
// One table: assistants across the top, features down the side.
// Row = [feature, line under it, cells, 1 if it also goes on the image]. Cell = [status, short label, note shown when the row opens].
// y Yes, n No (only when the company says so), u not confirmed in its official pages, l Yes with a catch, t plain text.
const order=['duet','dot','grok','muse','instinct']
const rows=[
['At a glance'],
['Made by','',[['t','Anthropic'],['t','OpenAI'],['t','SpaceXSI'],['t','Meta'],['t','Spear Street Technology']]],
['Starting price','per month in the U.S.',[['t','$20','With Claude Pro.'],['t','$20','With ChatGPT Plus.'],['t','$30','With X Premium. The $8 Plus plan doesn’t include it.'],['t','Free','Paid plans are $20 and $100 a month.'],['t','Free','For now. The terms say fees may come later.']],1],
['Free to start','',[['n','','You need Claude Pro or higher.'],['n','','You need ChatGPT Plus or higher.'],['l','Some accounts','Some accounts see Start trial: a usage credit with a 7-day window.'],['y','','Free, with a usage limit.'],['y','','No charge right now.']],1],
['Who can get it','',[['l','153 countries','Not the UK, Switzerland or the EEA. 18+.'],['l','Rolling out','OpenAI’s help page says the Plus rollout is gradual. 18+.'],['u','','I couldn’t confirm a country list.'],['l','Limited test','Limited testing, and not in every location. 18+.'],['l','Waitlist','You may land on a waitlist.']]],
['Building a team'],
['More than one assistant','a separate one for each role',[['l','Many channels','You can open a channel for every role. They all share the same memory.'],['n','','OpenAI says each member can create one personal dot.'],['y','Many Bots','Give each Bot its own name, role and instructions. I didn’t find a maximum.'],['l','Side chats','Side chats keep topics apart. I couldn’t confirm having more than one Muse.'],['l','By topic','One account. Conversations are sorted by topic.']],1],
['They pass work to each other','',[['u','','I couldn’t confirm that channels can hand off work by themselves.'],['n','','There’s only one dot.'],['y','','A Bot can message another Bot. You can also put two to six Bots in one group.'],['u','','I couldn’t confirm it in its official pages.'],['l','With friends','Its App Store page says it can plan together with your friends’ assistants.']]],
['Your own name and personality','',[['u','','It follows rules and instructions. I couldn’t confirm a name or personality setting.'],['y','','Name, character and instructions.'],['y','','Name, picture, role and ready-made templates.'],['y','','Name, personality, avatar and voice.'],['u','','I couldn’t confirm it in its official pages.']]],
['Remembers you','',[['y','','All channels share one memory.'],['y','','Uses your ChatGPT memories and makes its own.'],['y','','Ask what it remembers, then correct or delete it.'],['y','','Shared between your main chat and side chats.'],['y','','Uses past context. I didn’t find a way to edit it.']]],
['Where you can use it'],
['iPhone and Android','',[['y','','Its own Claude Duet app.'],['y','','Inside the ChatGPT app.'],['y','','A separate app from Grok.'],['y','','The Muse app.'],['y','','The Instinct app.']]],
['Computer app','',[['l','Mac only','A Mac with Apple silicon. Anywhere else, use the web.'],['y','','The ChatGPT desktop app, including on Windows.'],['y','','Mac, Windows and Linux.'],['l','Web','Use it in your browser.'],['n','','Its site lists iPhone and Android.']],1],
['WhatsApp','',[['u','','I couldn’t confirm it in its official pages.'],['u','','I couldn’t confirm it in its official pages.'],['u','','I couldn’t confirm it in its official pages.'],['y','','Message Muse directly in WhatsApp.'],['l','Not in the U.S.','Since December 14, its founder says it stays on WhatsApp in Europe, Brazil and Turkey.']],1],
['iMessage or texts','',[['u','','I couldn’t confirm it in its official pages.'],['l','Some Pro users','A beta for some Pro users in the U.S., Canada and Mexico. No regular SMS.'],['u','','I couldn’t confirm it in its official pages.'],['u','','I couldn’t confirm it in its official pages.'],['y','','iMessage and RCS. It also works in Signal and Telegram.']],1],
['Slack','',[['l','Limited','You can connect Slack, but with limited features.'],['y','','Set it up from ChatGPT on desktop.'],['y','','You can message your Bot in Slack.'],['u','','I couldn’t confirm it in its official pages.'],['u','','I couldn’t confirm it in its official pages.']],1],
['Talk to it out loud','',[['y','','Voice messages, plus voice calls in the Mac app.'],['y','','Voice calls inside the ChatGPT app.'],['y','','Voice chat with one Bot at a time.'],['l','Some countries','Voice mode is only in some countries.'],['y','','Call it or send a voice note.']],1],
['What it can do'],
['Calls businesses for you','',[['n','','Anthropic says it doesn’t make phone calls.'],['u','','It can’t call you at launch. I couldn’t confirm calls to businesses.'],['l','U.S., Canada, UK','It can book a table or ask about an order.'],['l','Paid, U.S. only','U.S. businesses only. 10 calls a day on Power, 20 on Maximum.'],['l','Personal use','It can call businesses, but its terms only allow calls for personal purposes.']],1],
['Messages you first','',[['y','','Sends a morning brief and follows up on threads that went quiet.'],['y','','Suggests ways to help and reaches out with important updates.'],['l','Main Bot','Your main Bot can check in and offer to take on work.'],['y','','The Ideas tab suggests tasks it could take on.'],['l','Few details','Its examples include a flight delay and a school form.']],1],
['Repeating tasks','like a stock check every Monday',[['y','','Ask for a routine in chat.'],['y','','You’ll find them under Scheduled.'],['y','','Runs at a set time or when something happens, like a new email.'],['y','','You’ll find them under Upcoming.'],['l','Reminders','Reminders, including by location. I couldn’t confirm repeating tasks.']],1],
['Works while you’re away','',[['y','','Checks your connected apps every few hours.'],['y','','Works on its own cloud computer.'],['y','','Keeps going with your laptop closed.'],['y','','Keeps going after you close the app.'],['l','Few details','Its examples show it watching email and flights.']]],
['Buys things with your OK','',[['y','','Asks before each purchase. It pays with Link, in six countries.'],['l','U.S. only','You approve every purchase in ChatGPT Wallet.'],['y','','It sends an order card and you press the pay button.'],['y','','You approve purchases before they happen.'],['y','','Checks with you before it buys.']],1],
['What it can reach'],
['Email and calendar','',[['y','','Gmail and Google Calendar.'],['y','','Google, Microsoft or iCloud.'],['y','','Gmail, Google Calendar and Outlook.'],['y','','Gmail and Google Calendar.'],['y','','Gmail and Google Calendar.']]],
['Business apps','',[['y','','Slack, QuickBooks, HubSpot and more.'],['y','','Slack, Google Drive and more.'],['y','','Google Sheets, Notion, Stripe and more.'],['y','','Instagram, Meta Business Manager and more.'],['l','Docs, contacts','I only found docs and contacts.']]],
['Its own cloud computer','',[['y','','With its own browser.'],['y','','The cloud browser depends on your plan and region.'],['y','','One computer, shared by all your Bots.'],['y','','Meta calls it Muse Secure VM. It comes with a browser.'],['u','','Its site says it can use a computer, without details.']],1],
['Works on your own computer','only if you allow it',[['l','Mac only','The Mac app can use apps and read folders you allow.'],['y','','Off until you turn it on.'],['y','','By default it asks you each time.'],['l','Chrome only','Through a Chrome extension.'],['u','','Not clear from its official pages.']],1],
['Asks before it acts','',[['l','Not always','Approval cards and rules. Routines won’t always ask first.'],['y','','You set the rules.'],['y','','Allow once, Always allow or Deny.'],['y','','You set it for each connector and for websites.'],['y','','Before purchases and sensitive actions. I didn’t find settings for it.']]],
['My take'],
['First job I’d give it','',[['s','Flag inventory risks'],['s','Keep a launch on track'],['s','Watch brand mentions'],['s','Plan a product shoot'],['s','Coordinate a delivery']]],
['Biggest advantage','',[['s','A channel for every role in the business'],['s','It lives inside ChatGPT, where your projects may already be'],['s','A whole team of Bots that can follow X and Reddit'],['s','You can start free and use it in WhatsApp'],['s','You can text it like a person']]],
['Watch out for','',[['s','Background work can use up your weekly Claude limit'],['s','There’s a daily limit, and it may go down'],['s','The highest starting price of the five'],['s','Free use is capped, and you may not have access yet'],['s','The least public documentation of the five']]]
]
const cellWords={y:'Yes',n:'No',u:'Couldn’t confirm',l:'',t:'',s:''}
const cell=c=>c[0]==='t'?'<b class="plain">'+c[1]+'</b>':c[0]==='s'?'<span class="say">'+c[1]+'</span>':
 (c[0]==='l'?'':'<i class="m '+c[0]+'" role="img" aria-label="'+cellWords[c[0]]+'"></i>')+(c[1]?'<span class="'+(c[0]==='l'?'pill':'tiny')+'">'+c[1]+'</span>':'')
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
  ['roles','A separate assistant for each role',{grok:2,duet:2,muse:1},'you can keep each role separate'],
  ['projects','Longer projects with files',{duet:2,dot:2,grok:2},'it has its own cloud computer for longer work'],
  ['calls','Making phone calls for me',{grok:2,muse:2,instinct:1},'it can call businesses for you'],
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
