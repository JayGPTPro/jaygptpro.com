// Detailed comparison. Checked on December 23, 2026, mostly on the companies' own pages. Sources: SOURCES.md.
// One table: assistants across the top, features down the side.
// Row = [feature, line under it, cells, 1 if it also goes on the image]. Cell = [status, short label, note shown when the row opens].
// y Yes, n No, u still open: nobody on the team could confirm it, l Yes with a catch, t plain text.
// tr() translates a string on the Hebrew pages (he/strings.js). ROOT is the path back to the shared files.
const tr=s=>(globalThis.HE||{})[s]||s,ROOT=globalThis.BASE||''
const order=['duet','dot','grok','muse','instinct']
// id, name, short name, starting price, when to pick it, access note
const assistants=[
['duet','Claude Duet','Duet','$20/mo','You want a separate channel for each role in your business.',''],
['dot','ChatGPT Dot','Dot','$20/mo','You already plan your projects in ChatGPT.',''],
['grok','Grok Bot','Grok Bot','$30/mo','You want to know what people say about your brand on X and Reddit.',''],
['muse','Muse','Muse','Free','You want to start for free, or talk to it in WhatsApp.',''],
['instinct','Instinct','Instinct','Free','You’d rather text it like a person.','Waitlist']
].map(([id,name,short,price,pick,note])=>({id,name,short,price,pick,note}))
// The rows everyone sees first. The rest open with the button under the table.
const main=['Starting price','Who can get it','More than one assistant','WhatsApp','Slack','Calls businesses for you','Works on your own computer','Asks before it acts']
const rows=[
['At a glance'],
['Made by','',[['s','Anthropic'],['s','OpenAI'],['s','SpaceXSI'],['s','Meta'],['s','Spear Street Technology']]],
['Starting price','per month in the U.S.',[['t','$20','With Claude Pro.'],['t','$20','With ChatGPT Plus.'],['t','$30','With X Premium. The $8 Plus plan doesn’t include it.'],['t','Free','Paid plans are $20 and $100 a month.'],['t','Free','For now. The terms say fees may come later.']],1],
['Who can get it','',[['l','153 countries','Not the UK, Switzerland or the EEA. 18+.'],['l','Rolling out','OpenAI’s help page says the Plus rollout is gradual. Includes the UK, Switzerland and the EEA. 18+.'],['u','','I couldn’t confirm a country list.'],['l','About 50 countries','Includes the U.S., Canada, UK, EU, India and Japan. Still rolling out, so you may not have it yet. 18+.'],['l','Waitlist','You may land on a waitlist.']]],
['Watch out for','',[['s','Background work can use up your weekly Claude limit'],['s','There’s a daily limit, and it may go down'],['s','The highest starting price of the five'],['s','Free use is capped, and it’s still rolling out'],['s','The least public documentation of the five']]],
['Building a team'],
['More than one assistant','a separate one for each role',[['y','','You can open a channel for every role. They all share the same memory.'],['n','','OpenAI says each member can create one personal dot.'],['y','','Give each Bot its own name, role and instructions. I didn’t find a maximum.'],['n','','There’s one Muse. Side chats keep topics apart, but they aren’t separate assistants.'],['n','','One account. Conversations are sorted by topic.']],1],
['They pass work to each other','',[['l','When you ask','In our test, one channel passed a task to another. With Hand off a task, the result came back too.'],['n','','There’s only one dot.'],['y','','A Bot can message another Bot. You can also put two to six Bots in one group.'],['l','With friends','Muse Network lets your Muse work with the Muses of people you trust.'],['l','With friends','Its App Store page says it can plan together with your friends’ assistants.']]],
['Your own name and personality','',[['l','With a rule','One rule in Settings > Rules made it answer as Donna. The built-in morning brief didn’t change.'],['y','','Name, character and instructions.'],['y','','Name, picture, role and ready-made templates.'],['y','','Name, personality, avatar and voice.'],['u','','I couldn’t confirm it in its official pages.']]],
['Where you can use it'],
['Computer app','',[['l','Mac only','A Mac with Apple silicon and macOS 26.5 or later. Anywhere else, use the web.'],['y','','The ChatGPT desktop app, including on Windows.'],['y','','Mac, Windows and Linux.'],['l','Mac and web','There’s a Mac app. Anywhere else, use your browser.'],['n','','Its site lists iPhone and Android.']],1],
['WhatsApp','',[['n','','Not yet. Anthropic says it’s working on letting you message Duet from more places.'],['n','','It isn’t in OpenAI’s list of ways to reach your dot.'],['n','','It isn’t in Grok’s list of places to chat with your Bots.'],['y','','Message Muse directly in WhatsApp. It isn’t on the WhatsApp Business app.'],['l','Some countries','It works in Europe, Brazil and Turkey. Since December 14, Meta blocks it in most other countries.']],1],
['iMessage or texts','',[['n','','Not yet. Anthropic says it’s working on letting you message Duet from more places.'],['l','Some Pro users','A beta for some Pro users in the U.S., Canada and Mexico. No regular SMS.'],['n','','It isn’t in Grok’s list of places to chat with your Bots.'],['n','','Meta lists WhatsApp, Messenger and Instagram. I didn’t find texts.'],['y','','iMessage and RCS. It also works in Signal and Telegram.']],1],
['Slack','',[['l','Limited','You can connect Slack, but with limited features.'],['y','','Set it up from ChatGPT on desktop.'],['y','','You can message your Bot in Slack.'],['l','Connects','You can connect Slack. I couldn’t confirm messaging Muse inside Slack.'],['u','','I couldn’t confirm it in its official pages.']],1],
['Talk to it out loud','',[['y','','Voice messages, plus live calls on the web, on a computer and on your phone.'],['y','','Voice calls inside the ChatGPT app.'],['y','','Voice chat with one Bot at a time.'],['l','Some countries','Voice mode is only in some countries.'],['y','','Call it or send a voice note.']],1],
['What it can do'],
['Calls businesses for you','',[['n','','Anthropic says it doesn’t make phone calls.'],['n','','Not yet. OpenAI is testing it with a small group of users.'],['l','Some countries','It can book a table or ask about an order. Its help page doesn’t say which countries.'],['l','Paid, U.S. only','U.S. businesses only. 10 calls a day on Power, 20 on Maximum. A few free users have early access.'],['n','','Not for work. Its terms only allow calls for personal purposes.']],1],
['Buys things with your OK','',[['y','','Asks before each purchase. It pays with Link, in six countries. Shop Pay works too, in the U.S.'],['l','Wallet: U.S. only','You approve every purchase in ChatGPT Wallet. It can also use a card saved on a store’s site, if you approve it.'],['y','','It sends an order card and you press the pay button. If you save a card in its Vault, it can pay without asking each time.'],['y','','You approve purchases before they happen. Amazon still blocks it, according to Semafor.'],['y','','Checks with you before it buys. For Amazon products, you check out on Amazon.']],1],
['What it can reach'],
['Business apps','',[['y','','Slack, QuickBooks, HubSpot and more.'],['y','','Slack, Google Drive and more.'],['y','','Google Sheets, Notion, Stripe and more.'],['y','','Instagram, Meta Business Manager and more.'],['l','Docs, contacts','I only found docs and contacts.']]],
['Works on your own computer','only if you allow it',[['l','Mac or Chrome','The Mac app can use apps and read folders you allow. It can also use your Chrome browser if you allow it.'],['y','','Off until you turn it on.'],['y','','By default it asks you each time.'],['l','Mac or Chrome','The Mac app can use your files and apps if you allow it. There’s also a Chrome extension.'],['u','','Not clear from its official pages.']],1],
['Asks before it acts','',[['l','Not always','Approval cards and rules. Routines won’t always ask first.'],['y','','For important actions. Some others run without asking, and you can add your own rules.'],['l','Not always','Most actions run on their own. Add an Ask first rule for the ones that matter.'],['y','','You set it for each connector and for websites.'],['y','','Before purchases and sensitive actions. I didn’t find settings for it.']],1]
]
const cellWords={y:'Yes',n:'No',u:'Couldn’t confirm',l:'',t:'',s:''}
const cell=c=>c[0]==='t'?'<b class="plain">'+tr(c[1])+'</b>':c[0]==='s'?'<span class="say">'+tr(c[1])+'</span>':
 (c[0]==='l'?'':'<i class="m '+c[0]+'" role="img" aria-label="'+tr(cellWords[c[0]])+'"></i>')+(c[1]?'<span class="'+(c[0]==='l'?'pill':'tiny')+'">'+tr(c[1])+'</span>':'')
