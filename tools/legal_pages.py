#!/usr/bin/env python3
"""Writes terms.html, privacy.html and delete-data.html at the repo root (the pages the sign-in and Plus screens link to).
Run: python3 tools/legal_pages.py. Edit the text below, then run it again. Modelled on Ariosifi's pages; read them over before launch."""
import pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
CONTACT = 'support@chirpifi.app'
UPDATED = 'December 13, 2026'
CSS = """:root{color-scheme:dark}body{margin:0;background:#0f1a16;color:#e9efe9;font:16px/1.6 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
main{max-width:720px;margin:0 auto;padding:28px 20px 60px}a{color:#e8c37a}h1{font-size:1.8rem;margin:.2em 0}h2{font-size:1.15rem;margin:1.6em 0 .4em}
.top{display:flex;gap:14px;flex-wrap:wrap;align-items:center;justify-content:space-between;border-bottom:1px solid #2a3a33;padding-bottom:12px}
.top b{font-size:1.2rem}.top nav{display:flex;gap:14px;font-size:.92rem}.muted{color:#9fb0a6}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #2a3a33;padding:6px 8px;text-align:left;vertical-align:top}"""
NAV = '<div class="top"><b>chirpifi<span style="color:#e8c37a">.</span> <span class="muted" style="font-size:.8rem">Quillfire Labs</span></b><nav><a href="./">Open chirpifi</a><a href="privacy.html">Privacy</a><a href="terms.html">Terms</a><a href="delete-data.html">Delete account</a></nav></div>'
MAIL = f'<a href="mailto:{CONTACT}">{CONTACT}</a>'

def page(name, title, body):
    (ROOT / name).write_text(f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
                             f'<title>{title} · chirpifi</title><style>{CSS}</style></head><body><main>{NAV}<h1>{title}</h1><p class="muted">Last updated {UPDATED}</p>{body}'
                             f'<p class="muted" style="margin-top:3em">© 2026 Quillfire Labs. chirpifi is made by Quillfire Labs.</p></main></body></html>\n')

page('privacy.html', 'Privacy Policy', f"""
<p>chirpifi is a companion for pet birds: an on-screen bird that listens and answers, with music, scenes and bird bands. It is made by Quillfire Labs (“we”) and runs in your web browser. This policy explains what information chirpifi uses, who handles it and how you can delete it.</p>
<h2>In short</h2><p>chirpifi collects as little as possible. Your bird, settings and recorded phrases stay on your device. Sound from your microphone is analysed on your device to hear your bird and is never sent to us. If you create an account, we keep what we need to run your account, free trial and subscription. We don’t sell your information, show ads, or use analytics or tracking tools.</p>
<h2>The microphone</h2><p>When the microphone is on, chirpifi listens on your device for your bird’s calls so the on-screen bird can answer. The sound is processed in your browser and is not recorded, stored or sent anywhere. Phrases you choose to record for the bird to say are saved only on your device. You can turn the microphone off at any time.</p>
<h2>What stays on your device</h2><p>Your birds and their looks, scenes, settings, volume levels, recorded phrases, and when you first opened chirpifi on this device (so the 7 free days can be counted) are saved in your browser’s storage. We can’t see them. Clearing your browser’s site data deletes them.</p>
<h2>Your account and subscription</h2><p>chirpifi gives you 7 days of full use, then needs a chirpifi Plus subscription. You don’t need an account to start your 7 days. To subscribe, or to use Plus on another device, you create an account with your email address (and a password, or a code we email you). For an account we keep your email address and account ID, when your 7 free days began, and whether your subscription is active and when it renews or ends. Passwords are stored only as a secure hash by our account provider. Payments are taken by Stripe; we never see or store your card details.</p>
<h2>Service providers</h2><p>Each handles information only as needed to do its job for us, under its own privacy policy:</p>
<table><tr><th>Provider</th><th>What it does for chirpifi</th></tr><tr><td>Supabase</td><td>Sign-in and account storage</td></tr><tr><td>RevenueCat</td><td>Subscription status and purchase history</td></tr><tr><td>Stripe</td><td>Subscription payments</td></tr><tr><td>Cloudflare</td><td>Storing and delivering songs and sounds</td></tr><tr><td>GitHub Pages</td><td>Website hosting</td></tr></table>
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
print('wrote terms.html, privacy.html, delete-data.html')
