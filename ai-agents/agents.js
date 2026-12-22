const agents = [
{
 id:"duet",name:"Claude Duet",short:"Duet",maker:"Anthropic",start:"https://claude.com/product/claude-duet",action:"Get Claude Duet",
 price:"$20/mo",plan:"Claude Pro",accent:"#e77b4d",where:"Web, Mac, iOS, Android",
 job:"Flag inventory risks",why:"You can give each role its own channel and keep tasks and routines in one place.",limit:"It keeps working in the background, so you can hit your weekly Claude limit sooner.",
 choice:"I want a heads-up before I run low on stock.",
 title:"Turn supplier updates into one alert",lead:"I’d start with an Inventory channel. Tell it what to check and when you want an alert. For example, I only want a heads-up when an item might run out before the next shipment.",
 steps:[
 ["Open Duet with your Claude account.","Use claude.ai/duet on any computer, or get the separate Claude Duet app for iPhone, Android or a Mac with Apple silicon. Apps you already connected to Claude carry over, so check that list first."],
 ["Give inventory its own channel.","Start a channel called Inventory and paste the sample below. You can do the first run in your main thread, too. Channels keep topics apart, but they share the same memory."],
 ["Check the numbers before you automate.","You should get one alert and one request for missing data. Try a fresh export next. The Tasks tab shows what’s running and what’s waiting for you."]],
 prompt:"You’re my inventory analyst. Use only the numbers in this message. Only flag items that could sell out before replenishment. Blue mugs have 84 units left, sell 12 per day and restock in 9 days. Red mugs have 80 left, sell 10 per day and restock in 6 days. White mugs have 100 left and sell 10 per day, but have no confirmed restock date. Assume steady sales and that stock becomes sellable after the stated number of full days. Give me one short alert per risk, show your math and list missing data separately. Draft one supplier question. Run once. Don’t send or change anything.",
 expect:"Blue mugs need attention. You have seven days of stock and a two-day gap before the next shipment. At 12 a day, that’s 24 units you could miss out on selling. Red mugs are covered. The supplier question should ask when the next white mugs arrive.",
 next:"Once Duet can read your latest inventory report, ask it to check your stock every weekday. Have it include the report’s date and flag it if the data is out of date. Routines won’t always ask before they act, so say what needs your OK. To stop everything, use Pause all scheduled tasks in settings.",
 gallery:[["duet7.webp","Tasks","Look at All channels at the top. That’s where you filter tasks by channel. Needs input means it’s waiting for you.","Claude Duet Tasks tab with an All channels filter and three tasks marked Working, Ready for review and Needs input"],["duet5.webp","Drafts","Duet wrote the email and stopped. Edit it or choose Send.","Claude Duet showing a drafted weekly update email with Edit and Send buttons"],["duet11.webp","Results","Open a task to check the finished work, then reply right there.","Claude Duet task with a finished launch plan deck and a Reply to task box"]],
 credit:"Screenshots: Anthropic",galleryUrl:"https://apps.apple.com/us/app/claude-duet-by-anthropic/id6803276000",
 links:[["Getting started","https://support.claude.com/en/articles/17631495-get-started-with-claude-duet"],["Pro pricing","https://support.claude.com/en/articles/8325606-what-is-the-pro-plan"],["Apps and approvals","https://claude.com/product/claude-duet"],["Usage limits","https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work"]]
},
{
 id:"dot",name:"ChatGPT Dot",short:"Dot",maker:"OpenAI",start:"https://chatgpt.com/dots/",action:"Open Dots in ChatGPT",
 price:"$20/mo",plan:"ChatGPT Plus",accent:"#7060de",where:"ChatGPT on the web, desktop, iOS and Android",
 job:"Keep a launch on track",why:"An ongoing project assistant inside ChatGPT with its own cloud computer.",limit:"On your phone it only works in the ChatGPT app. There’s a daily limit, and OpenAI says it may go down.",
 choice:"I have a launch with too many moving parts.",
 title:"Spot the task holding up a launch",lead:"If your launch plan already lives in ChatGPT, give your dot the messy notes. See whether it can spot a scheduling conflict before you hand it the whole project.",
 steps:[
 ["Set up your dot.","Use chatgpt.com/dots on desktop. In the ChatGPT mobile app, look for the Dot tab or Dots in the sidebar. Follow the setup and give your dot a name. If you have Plus and don’t see it, OpenAI’s help page says the rollout is gradual."],
 ["Send a small project brief.","Paste the notes below in your dot’s conversation. I’d keep everything in the chat for this first test. It doesn’t need your inbox."],
 ["Check the plan.","Make sure the tasks are in the right order and it’s clear who’s doing what. Ask for a checklist you can reuse. Once the plan looks right, add the dates."]],
 prompt:"Turn these launch notes into a checklist. For each task, tell me who’s responsible, what needs to happen first and when it can start. If nobody is assigned, say so. We work Monday through Friday. A sample arrives Tuesday evening. Mia needs one full workday after it arrives to shoot the product. Leo needs two full workdays after the shoot to finish the images. Ads can start the next workday after final images. Our target is Friday morning. Is it possible? Show the earliest launch and draft a two-line update. Don’t send it, edit any files or schedule anything.",
 expect:"Mia shoots Wednesday. Leo edits Thursday and Friday. The earliest ad launch is Monday, assuming no holidays. Friday morning is too early. It should also notice that nobody is assigned to the ads.",
 next:"If you want a reminder, ask for it separately. Tell your dot to check in about the sample at a specific date and time, then open Scheduled in ChatGPT and make sure it’s there. You can pause it from the dot’s Activity.",
 gallery:[["dot-35.jpg","Setup","Pick a name and a character. You can change both later.","Customize your dot window with colors, characters, pets and a name field"],["dot-95.jpg","Brief","In this example, the dot has access to email and Slack. You don’t need either for the launch checklist.","Conversation with a dot named ginger that groups client questions into three bullets"],["dot-155.jpg","Output","The document opens next to the chat, so you can check it against what you asked for.","Dot conversation beside a finished website kickoff guide with checkboxes"]],
 credit:"Screenshots: OpenAI walkthrough, 0:35, 1:35, 2:35",galleryUrl:"https://developers.openai.com/training/walkthroughs/dots/get-started",
 links:[["Getting started","https://help.openai.com/en/articles/20001530-getting-started-with-your-dot"],["Plan access","https://openai.com/index/bringing-dots-to-more-people-in-chatgpt/"],["Plus pricing","https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus"]]
},
{
 id:"grok",name:"Grok Bot",short:"Grok Bot",maker:"SpaceXSI",start:"https://grok.com/product/bot",action:"Get Grok Bot",
 price:"$30/mo",plan:"The X Subscription · Premium",accent:"#242d48",where:"Mac, Windows, Linux, iOS, Android",
 job:"Watch brand mentions",why:"Dedicated Bots can monitor public conversations on X, Reddit and the web.",limit:"The $8 Plus plan doesn’t include it. All your Bots share one cloud computer, files and logins.",
 choice:"I want to know what shoppers say about my brand.",
 title:"Find complaints worth investigating",lead:"A post about a leaking lid is useful if you can trace it to the right product. I’d run one public search and check the results before asking for a regular report.",
 steps:[
 ["Install Grok Bot and sign in.","It’s a separate app from Grok. If you already pay for SuperGrok or X Premium+, check whether you can link it before paying again. Compare prices on grok.com first, because the iPhone app lists different plans."],
 ["Create a Bot to watch your brand.","On desktop, select New Bot (+) in the sidebar, name it Brand Watch and choose Create. On mobile, tap + and choose New Bot. There’s also a ready-made template called Overheard that watches brand mentions."],
 ["Verify the sources.","Replace the brand and product below. Open each link, check its date and remove anything that refers to another product. Only then consider a routine."]],
 prompt:"Run one public search for [brand] and [product model] on X, Reddit and the open web from the last 14 days. Find up to 3 distinct first-hand customer complaints. For each, give the date, direct link, product match and a one-sentence summary. Skip ads, reposts and ambiguous matches. If a source is inaccessible, say so. If there are no verified matches, say that. Don’t log in, post, reply or create a routine.",
 expect:"A short list with dates and working links. If it can’t verify any complaints, it should say so. Open the originals. Three complaints about a leaking lid are worth looking into, but they won’t tell you what percentage of your lids leak.",
 next:"Ask Brand Watch to repeat the search every Monday at 9 a.m. ET. Have it report only new, verified mentions. To check it on desktop, click the Bot’s name and open Details. You’ll see the routine there, with a switch to pause it. The time zone is in Settings, under Bot.",
 gallery:[["grok3.webp","Sign in","Make sure you’re in the Grok Bot app and signed in to the account with the right plan.","Grok Bot welcome screen with Log in and Sign up buttons"],["grok13.webp","Routines","Notice how the request says both when to run and when to notify you.","Grok Bot chat where a user asks for a weekday 8am inbox check and the Bot confirms the schedule"],["grok-approval.webp","Approval","The Bot drafted an email and waited. Save the draft or choose Send.","Grok Bot showing a drafted pricing email with Manage Rules, Save Draft and Send"]],
 credit:"Screenshots: Grok Bot",galleryUrl:"https://apps.apple.com/us/app/id6794501026",
 links:[["Getting started","https://docs.grok.com/grok-bot/get-started"],["Mobile setup","https://docs.grok.com/grok-bot/mobile"],["Routines","https://docs.grok.com/grok-bot/skills-routines-and-automations"],["Overheard template","https://grok.com/marketplace/bots/overheard"],["Eligible plans","https://docs.grok.com/x-subscription/grok-bot"],["Pricing","https://grok.com/help/account-and-billing/pricing"]]
},
{
 id:"muse",name:"Muse",short:"Muse",maker:"Meta",start:"https://muse.ai/",action:"Open Muse",
 price:"Free tier",plan:"Power $20/mo · Maximum $100/mo",accent:"#1671ea",where:"Web, iOS, Android, WhatsApp",
 job:"Plan a product shoot",why:"Side chats and reminders let you turn a quick idea into a plan on your phone.",limit:"Free usage is capped. Meta calls it limited testing, so you may not have access yet.",
 choice:"I have 30 minutes to plan a product shoot.",
 title:"Turn a voice note into a shot list",lead:"Let’s say you have 30 minutes with a product sample before you send it back. I’d start with the photos that answer the questions shoppers keep asking.",
 steps:[
 ["Open Muse and sign in.","Use a Meta account on the web or in the app. Begin in Chat. On your phone, you can use the microphone on your keyboard to dictate the prompt below. Voice mode is only available in some countries."],
 ["Create a side chat for the shoot.","From Chat, open the top-left menu and tap the pencil-and-note icon. Side chats organize the work. Muse can still use context across chats."],
 ["Review the plan and add a reminder.","Check that the shots fit the time available. To add a reminder, give Muse a date, time and time zone. Tap the Assistant icon, then Upcoming, to make sure it’s there."]],
 prompt:"I have 30 minutes, one blue travel mug, a phone, a ruler and a kitchen table. Buyers ask how tall the mug is, how the lid opens and whether it fits their cup holder. Plan 3 shots, one per question. Give me framing, props, minutes per shot and what I must measure before I make a claim. Include setup time. No invented dimensions or universal fit claims. Keep this in chat. Don’t post or schedule anything.",
 expect:"A shot list that fits into 30 minutes with only what’s on the table. For the cup holder question, look for a photo that shows the diameter of the base, so shoppers can compare it with their own.",
 next:"Ask for a reminder to measure the base at a specific time. Then open Upcoming and make sure the reminder is there. Muse lists connectors like Gmail and Meta Business Manager. Meta’s materials don’t mention one for Amazon.",
 gallery:[["muse1.webp","Chat","Keep adding details to the same conversation. The menu at the top left is where you start a side chat.","Muse chat about a school field trip form with a menu icon at the top left"],["muse7.webp","Connections","These are the apps you can connect. Our shot list doesn’t need any of them.","Muse Connectors screen listing Instagram, Meta Business Manager, OpenTable, Gmail and Google Calendar"],["muse3.webp","Approval","Check the store, the item and the total before you tap Allow.","Muse checkout request for an $80 stroller with Deny and Allow buttons"]],
 credit:"Screenshots: Meta",galleryUrl:"https://apps.apple.com/us/app/id6760173601",
 links:[["Getting started","https://www.meta.com/help/superintelligence/1331373868832401/"],["Plans and pricing","https://www.meta.com/help/subscriptions/1021145227643680/"]]
},
{
 id:"instinct",name:"Instinct",short:"Instinct",maker:"Spear Street Technology",start:"https://instinct.com/",action:"Check Instinct access",
 price:"Free for now",plan:"Check current access",accent:"#67594b",where:"Text, calls, Signal, Telegram, iOS, Android",
 job:"Coordinate a delivery",why:"You text or call it like a person, and it can use a phone and a computer for you.",limit:"You may land on a waitlist. Under its terms, checking its work is on you.",
 choice:"I need to coordinate a delivery to my prep center.",
 title:"Rehearse a call to your prep center",lead:"You have a truck arriving Friday and a prep center that stops receiving at noon. Ask Instinct what needs to be confirmed before anyone picks up the phone.",
 steps:[
 ["Check access at instinct.com.","Sign in with your phone number, or use an invite from someone who has it. If you end up on the waitlist, run the prompt in one of the other four for now."],
 ["Send a text or voice note.","Once you have access, use the app or an available messaging channel. Start with the sample below. Leave out the business name and phone number."],
 ["Review the call script.","Look for the receiving cutoff, unloading time and a fallback. For this first test, I’d just ask for the script. You’ll still need to confirm the time with the prep center."]],
 prompt:"Draft a call script for my prep center. It receives goods Friday from 9 a.m. to noon ET. The truck can arrive between 10:30 and 11:30 a.m. ET. Unloading takes 45 minutes and must finish by noon. Assume unloading starts as soon as the truck arrives. What’s the latest it can arrive and still finish on time? What do I need to confirm with the carrier, and what should I do if they can’t guarantee it? Do not call, message, book, pay or change anything. Stop after the script.",
 expect:"11:15 a.m. ET is the latest it can arrive, with no room for delays. At 11:30, unloading ends at 12:15. Ask for an earlier guaranteed arrival or another slot.",
 next:"If you want to delegate a real call, tell it who to call, what to say and what it can’t agree to. Have it show you the call plan before it dials. Get a written recap, then confirm the slot with the prep center yourself.",
 gallery:[["instinct5.webp","Voice note","It came back with a time and a price, and asked before booking.","Instinct conversation where a voice note about a sink leak leads to a plumber booking"],["instinct7.webp","Topics","Conversations are sorted by topic, so the delivery stays separate from everything else.","Instinct sidebar with conversations organized by topic"],["instinct-approval.webp","Approval","It asks before using a saved login. Allow once approves it just this time.","Instinct in iMessage asking to use an airline login with Don’t allow and Allow once buttons"]],
 credit:"Screenshots: Instinct",galleryUrl:"https://apps.apple.com/us/app/instinct-personal-assistant/id6759595676",
 links:[["How it works","https://instinct.com/"],["Price and terms","https://instinct.com/terms"],["Waitlist","https://instinct.com/waitlist"],["Amazon shopping announcement","https://www.aboutamazon.com/news/retail/amazon-instinct-alexa-for-shopping"]]
}
];
