// The look of every AI Team Challenge email, taken from the JayCademy webinar emails (Dec 30, 2026):
// white page, Figtree text, Chillax headings, teal links, navy button with yellow text, Jay's signature.
// Used by ai-team-portal (sign-in code, day mails) and by stripe-webhook (welcome, sale note).
// A change here needs BOTH functions deployed.
export const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as Record<string, string>)[c]);

const SANS = `font-family:'Figtree',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;`;
const HEAD = `font-family:'Chillax','Figtree',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;`;
const TEXT = `${SANS}font-size:16px;line-height:25px;color:#20373B;`;
const ASSETS = 'https://jaygptpro.com/email-assets/webinar-jan-2027';

// These take ready HTML, so escape anything that came from a person or a file.
export const p = (html: string, bottom = 16) => `<p class="ink" style="margin:0 0 ${bottom}px;${TEXT}">${html}</p>`;
export const b = (html: string) => `<strong style="font-weight:700;">${html}</strong>`;
export const h = (html: string) => `<p class="teal" style="margin:30px 0 10px;${HEAD}font-size:20px;line-height:26px;color:#2D7380;font-weight:600;">${html}</p>`;
export const link = (url: string, html: string) => `<a href="${esc(url)}" class="teal" style="color:#2D7380;font-weight:700;text-decoration:underline;">${html}</a>`;
export const btn = (url: string, label: string) => `<table role="presentation" class="btn" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 22px;"><tr><td class="btnc" bgcolor="#20373B" style="background-color:#20373B;border-radius:10px;"><a href="${esc(url)}" style="display:inline-block;padding:13px 24px;${HEAD}font-size:16px;line-height:22px;font-weight:600;color:#FFC64F;text-decoration:none;">${esc(label)}</a></td></tr></table>`;
export const code = (digits: string) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px;"><tr><td class="box" bgcolor="#EAF3F5" style="background-color:#EAF3F5;border-radius:10px;padding:16px 24px;"><span class="ink" style="${SANS}font-size:32px;line-height:38px;font-weight:700;letter-spacing:5px;color:#20373B;">${esc(digits)}</span></td></tr></table>`;
export const teamPhoto = (url: string) => `<div style="margin:22px 0 24px;"><a href="${esc(url)}" style="text-decoration:none;"><img src="${ASSETS}/ai-team-selfie.jpg" width="600" height="403" alt="Jay with an AI team, powered by Claude Duet." style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:14px;${SANS}font-size:14px;line-height:20px;color:#4F6B71;"></a></div>`;
const sign = (name: string) => `<img src="${ASSETS}/${name}.png" width="84" height="61" alt="Jay" style="display:block;width:84px;height:61px;border:0;${SANS}font-size:22px;color:#4F6B71;">`;
export const signature = `<div style="margin:8px 0 18px;"><div class="lt">${sign('signature-navy')}</div><!--[if !mso]><!--><div class="dk" style="display:none;max-height:0;overflow:hidden;">${sign('signature-light')}</div><!--<![endif]--></div>`;

/** The whole email. preheader: the grey line an inbox shows after the subject. why: the small line at the bottom. */
export const page = (preheader: string, body: string, why: string) => `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>The AI Team Challenge</title>
<!--[if !mso]><!-->
<link href="https://api.fontshare.com/v2/css?f[]=chillax@600&display=swap" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;700&display=swap" rel="stylesheet">
<!--<![endif]-->
<!--[if mso]><style>p,td,a,span{font-family:Arial,Helvetica,sans-serif !important;}</style><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<style>
:root{color-scheme:light dark;supported-color-schemes:light dark;}
body{margin:0;padding:0;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;}
@media (prefers-color-scheme:dark){
.bg{background-color:#121A1C !important;}
.ink{color:#E8EFF0 !important;}
.soft{color:#A9BCC0 !important;}
.teal{color:#8CCAD7 !important;}
.btnc{background-color:#245560 !important;}
.box{background-color:#1E2C30 !important;}
.lt{display:none !important;}
.dk{display:block !important;max-height:none !important;}
}
@media (max-width:600px){.btn a{padding:13px 18px !important;}}
</style>
</head>
<body class="bg" style="margin:0;padding:0;background-color:#ffffff;">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${esc(preheader)}${'&#847;&zwnj;&nbsp;'.repeat(60)}</div>
<table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background-color:#ffffff;"><tr><td align="left" style="padding:24px 20px 32px;">
<!--[if mso]><table role="presentation" width="680" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<div style="max-width:680px;text-align:left;">
${body}
<p class="soft" style="margin:44px 0 0;${SANS}font-size:12px;line-height:19px;color:#4F6B71;">JayCademy<br>${esc(why)}</p>
</div>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>`;
