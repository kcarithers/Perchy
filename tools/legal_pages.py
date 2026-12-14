#!/usr/bin/env python3
"""Writes support.html, terms.html, privacy.html and delete-data.html at the repo root (the pages the sign-in and Plus screens link to).
Run: python3 tools/legal_pages.py. Edit the text below, then run it again. Modelled on Ariosifi's pages; read them over before launch."""
import pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
CONTACT = 'support@chirpifi.app'
UPDATED = 'December 13, 2026'
CSS = """:root{color-scheme:dark}body{margin:0;background:#101a17;color:#e9efe9;font:16px/1.6 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
main,header,footer{max-width:760px;margin:0 auto;padding:0 20px}header{padding-top:24px}a{color:#e8c37a}h1{font-size:1.8rem;margin:1.2em 0 .1em}h2{font-size:1.15rem;margin:1.6em 0 .4em}h3{font-size:1rem;margin:1.2em 0 .2em}
.bar{display:flex;align-items:center;justify-content:space-between;gap:14px}.brand{display:flex;align-items:center;gap:12px;color:inherit;text-decoration:none}
.logo{width:48px;height:48px;border-radius:12px;background:#1d2a26;display:grid;place-items:center}.logo svg{width:26px;height:26px;fill:none;stroke:#e8c37a;stroke-width:1.7;stroke-linejoin:round}
.name b{display:block;font-size:1.3rem;line-height:1.1}.name small{display:block;font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;color:#9fb0a6;font-weight:700}
.open{font-weight:700;color:#e8c37a}nav{display:flex;flex-wrap:wrap;gap:6px 24px;margin:16px 0 0;font-size:1.02rem}nav a{color:#c6d1ca;text-decoration:none}nav a[aria-current]{color:#fff;text-decoration:underline}
.muted{color:#9fb0a6}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #2a3a33;padding:6px 8px;text-align:left;vertical-align:top}
footer{border-top:1px solid #2a3a33;margin-top:48px;padding-top:20px;padding-bottom:40px}footer p{color:#9fb0a6;font-size:.9rem}"""
LOGO = '<svg viewBox="0 0 24 24"><path d="M16 7h3l3 3-3 2-3 5c-2 3-7 4-11 1l-3 2 3-6c-1-4 2-7 6-7z"/></svg>'
PAGES = [('support.html', 'Support'), ('privacy.html', 'Privacy'), ('terms.html', 'Terms'), ('delete-data.html', 'Delete account')]
def bar(cur):
    nav = ''.join(f'<a href="{h}"' + (' aria-current="page"' if h == cur else '') + f'>{t}</a>' for h, t in PAGES)
    return (f'<div class="bar"><a class="brand" href="./"><span class="logo">{LOGO}</span><span class="name"><b>chirpifi</b><small>Quillfire Labs</small></span></a>'
            f'<a class="open" href="./">Open chirpifi</a></div><nav>{nav}</nav>')
MAIL = f'<a href="mailto:{CONTACT}">{CONTACT}</a>'

def page(name, title, body):
    (ROOT / name).write_text(f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
                             f'<title>{title} · chirpifi</title><style>{CSS}</style></head><body><header>{bar(name)}</header><main><h1>{title}</h1><p class="muted">Last updated {UPDATED}</p>{body}</main>'
                             f'<footer>{bar(name)}<p>© 2026 Quillfire Labs. chirpifi is made by Quillfire Labs.</p></footer></body></html>\n')

page('support.html', 'chirpifi support', f"""
<p>chirpifi is a companion for pet birds: an on-screen bird that listens and answers your bird, with music, scenes and bird bands, made by Quillfire Labs.</p>
<h2>Contact us</h2><p>Questions, problems or ideas: {MAIL}. We usually reply within a few days. It helps to include your phone or computer, your browser, and what you were doing when the problem happened.</p>
<h2>Common questions</h2>
<h3>How much does chirpifi cost?</h3><p>Your first 7 days include everything, free. No payment details are needed, and you won’t be charged when the 7 days end. To keep using chirpifi after that, subscribe to chirpifi Plus for $9.99 USD a year (or the local price shown at checkout). It renews each year until you cancel.</p>
<h3>Will I be charged when my free trial ends?</h3><p>No. The trial never turns into a payment by itself. You are only charged if you choose to subscribe.</p>
<h3>Do I need an account?</h3><p>Not for your 7 free days. You need one to subscribe, or to use Plus on another phone or computer. Create it in the app under Account.</p>
<h3>How do I cancel?</h3><p>Account → Manage subscription. After cancelling, you keep Plus until the end of the year you already paid for.</p>
<h3>How do I get a refund?</h3><p>Email us and we’ll look at it right away.</p>
<h3>Can I use one subscription on several devices?</h3><p>Yes. Sign in with the same account on each phone or browser.</p>
<h3>I subscribed but the app says my trial ended.</h3><p>Open Account, sign in with the same email you used to subscribe, and tap Restore purchase.</p>
<h3>I forgot my password, or the email didn’t arrive.</h3><p>Use “Forgot password” or “Email me a sign-in code instead” on the sign-in screen. Check your spam or promotions folder and allow a few minutes.</p>
<h3>Does chirpifi record my bird or me?</h3><p>No. The microphone is used on your device only, to hear your bird so the on-screen bird can answer. Nothing is recorded or sent. Phrases you choose to record stay on your device.</p>
<h3>My bird doesn’t react.</h3><p>Give it a few days, keep the volume comfortable, and put the phone where your bird can see and hear it. Some birds answer chirps from a distance more than a bird on screen.</p>
<h3>Why don’t my birds and settings show up on another device?</h3><p>They are stored only in the browser where you made them, so they don’t sync and can’t be recovered after you clear site data.</p>
<h3>What happens if I delete my account while subscribed?</h3><p>Deleting your account doesn’t cancel the subscription, so cancel it first. If you already deleted it and are still being charged, email us and we’ll sort it out.</p>
<h3>How do I delete my account?</h3><p>In the app: Account → Delete account. Or see <a href="delete-data.html">Delete your account and data</a>.</p>""")

page('privacy.html', 'Privacy Policy', f"""
<p>chirpifi is a companion for pet birds: an on-screen bird that listens and answers, with music, scenes and bird bands. It is made by Quillfire Labs (“we”) and runs in your web browser. This policy explains what information chirpifi uses, who handles it and how you can delete it.</p>
<h2>In short</h2><p>chirpifi collects as little as possible. Your bird, settings and recorded phrases stay on your device. Sound from your microphone is analysed on your device to hear your bird and is never sent to us. If you create an account, we keep what we need to run your account, free trial and subscription. We don’t sell your information, show ads, or use analytics or tracking tools.</p>
<h2>The microphone</h2><p>When the microphone is on, chirpifi listens on your device for your bird’s calls so the on-screen bird can answer. The sound is processed in your browser and is not recorded, stored or sent anywhere. Phrases you choose to record for the bird to say are saved only on your device. You can turn the microphone off at any time.</p>
<h2>What stays on your device</h2><p>Your birds and their looks, scenes, settings, volume levels, recorded phrases, and when you first opened chirpifi on this device (so the 7 free days can be counted) are saved in your browser’s storage. We can’t see them. Clearing your browser’s site data deletes them.</p>
<h2>Your account and subscription</h2><p>chirpifi gives you 7 days of full use, then needs a chirpifi Plus subscription. You don’t need an account to start your 7 days. To subscribe, or to use Plus on another device, you create an account with your email address (and a password, or a code we email you). For an account we keep your email address and account ID, when your 7 free days began, and whether your subscription is active and when it renews or ends. Passwords are stored only as a secure hash by our account provider. Payments are taken by Stripe; we never see or store your card details.</p>
<h2>Service providers</h2><p>Each handles information only as needed to do its job for us, under its own privacy policy:</p>
<table><tr><th>Provider</th><th>What it does for chirpifi</th></tr><tr><td>Supabase</td><td>Sign-in and account storage</td></tr><tr><td>RevenueCat</td><td>Subscription status and purchase history</td></tr><tr><td>Stripe</td><td>Subscription payments</td></tr><tr><td>Cloudflare</td><td>Storing and delivering songs and sounds</td></tr><tr><td>Vercel</td><td>Website hosting at chirpifi.app</td></tr></table>
<p>These providers receive standard technical information with each request, such as your IP address and browser type, to deliver files and keep the service secure. We may disclose information if the law requires it, or to protect the service from fraud or abuse.</p>
<h2>How long we keep it</h2><p>We keep account information while your account exists. When you delete your account, we delete it from our systems; payment records kept by Stripe and RevenueCat follow their legal retention rules.</p>
<h2>Your choices</h2><p>You can delete your account from inside chirpifi (Account → Delete account) or by emailing {MAIL}. See <a href="delete-data.html">Delete your account and data</a>.</p>
<h2>Children</h2><p>chirpifi is not directed to children under 13, and we don’t knowingly collect information from them.</p>
<h2>Contact</h2><p>Questions: {MAIL}.</p>""")

page('terms.html', 'Terms of Use', f"""
<p>These terms cover your use of chirpifi, provided by Quillfire Labs (“we”). By using chirpifi you agree to them. If you don’t agree, please don’t use it.</p>
<h2>Who can use chirpifi</h2><p>You must be at least 13 years old. If you are under the age of majority where you live, a parent or guardian must agree to these terms for you and handle any purchase.</p>
<h2>Using chirpifi</h2><p>chirpifi is for personal, non-commercial use. Please don’t copy, download, redistribute or resell its music, sounds, characters or artwork, or try to disrupt or overload the service. You are responsible for keeping your account’s email and password safe.</p>
<h2>Your bird</h2><p>chirpifi is entertainment and company for your pet. It is not a substitute for a real companion, veterinary care or proper attention. Keep volumes comfortable for your bird, and stop if your bird seems stressed.</p>
<h2>Free trial and chirpifi Plus</h2>
<p><b>Free trial.</b> Your first 7 days include everything, with no payment details needed. Nothing is charged when the 7 days end; to keep using chirpifi, you choose to subscribe.</p>
<p><b>Price and renewal.</b> chirpifi Plus costs $9.99 USD per year, or the local price shown before you buy. It renews automatically each year until you cancel.</p>
<p><b>Cancelling.</b> Use Account → Manage subscription. After cancelling, you keep Plus until the end of the year you already paid for.</p>
<p><b>Refunds.</b> Email {MAIL} to ask for a refund; we review each request fairly and always honor the rights the law gives you.</p>
<p><b>Price changes.</b> We will tell you in advance, and you can cancel before a new price applies.</p>
<p>Deleting your account does not cancel a subscription, so cancel first.</p>
<h2>Content</h2><p>The music, sounds, characters, artwork and software in chirpifi belong to Quillfire Labs or its licensors. Features, birds, acts and songs may be added, changed or removed over time.</p>
<h2>Disclaimers and liability</h2><p>chirpifi is provided “as is”, without warranties of any kind, to the extent the law allows. To the extent permitted by law, our total liability is limited to the amount you paid us in the 12 months before the claim. Nothing here limits consumer rights that can’t be waived.</p>
<h2>Governing law</h2><p>These terms are governed by the laws of the State of Texas, United States. This doesn’t take away protections you have under the consumer laws of the place where you live.</p>
<h2>Changes</h2><p>We may update these terms and will revise the date above. For important changes we will give notice in the app or by email.</p>
<h2>Contact</h2><p>Questions: {MAIL}.</p>""")

page('delete-data.html', 'Delete your account and data', f"""
<p>You can delete your chirpifi account and everything we store for it at any time.</p>
<h2>In the app</h2><ol><li>Open chirpifi and tap the Account button at the top (or the ⋮ menu in full screen, then Account).</li><li>Tap <b>Delete account</b>, type DELETE and confirm.</li></ol>
<p>This deletes your account, email address, trial start and subscription record from our systems right away.</p>
<h2>By email</h2><p>Email {MAIL} from the address on your account and ask us to delete it. We’ll do it within 30 days and reply when it’s done.</p>
<h2>Before you delete</h2><p>Deleting your account does <b>not</b> cancel a subscription. Cancel it first in Account → Manage subscription, or you may be charged again.</p>
<h2>Data on your device</h2><p>Your birds, settings and recorded phrases live only in your browser. To remove them, clear this site’s data in your browser settings.</p>""")
print('wrote support.html, terms.html, privacy.html, delete-data.html')
