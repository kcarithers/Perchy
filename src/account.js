// ---------- Accounts and chirpifi Plus ----------
// The same plan and setup as Ariosifi (Kyle, 2026-12-13): full use for 7 days, then nothing without chirpifi Plus, $9.99 a year.
// The 7 days start the first time someone opens a version with the paywall switched on (no card, no account).
// Sign-in: Supabase (email + password, email code, optional Google). Payments: RevenueCat Web Billing, which charges through Stripe.
// Nothing is live until the keys below are filled in: no Account button, no trial clock, no paywall, exactly as before.
// The paywall only applies once billing works too, so nobody is ever locked out with no way to pay. See docs/accounts-setup.md.
// Try it on any preview: add ?account=demo (trial running) or ?account=expired (7 days used up); ?account=off leaves demo mode.
const ACCOUNT_KEYS = {
  supabaseUrl: 'https://ikmtjvcvkrwavnggdbhr.supabase.co',   // the chirpifi Supabase project (public); Request a bird uses it too
  supabaseAnonKey: 'sb_publishable_JLdlWo4FhXfvfcAl4_FHJw_oiTG38mu',   // publishable key (public, safe in the page)
  revenueCatWebKey: 'rcb_xYWwVeZFSVbbMkljEBEOHQBHMnWz',   // RevenueCat Billing public key, project chirpifi (Kyle, 2026-12-14)
  google: false,          // show "Continue with Google" (needs the Google provider on in Supabase)
};
const PLAN = {name: 'chirpifi Plus', entitlement: 'chirpifi_pro', offering: 'default', priceLabel: '$9.99 / year', trialDays: 7};
const DAY = 86400000;
const ACC_K = {demo: 'chirpifi.account.demo', demoUser: 'chirpifi.account.demoUser', demoPlus: 'chirpifi.account.demoPlus', demoTrial: 'chirpifi.account.demoTrial', trial: 'chirpifi.trial.v1', sub: 'chirpifi.plus.v1', auth: 'chirpifi.auth.v1'};
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };

function accountDemo() {
  try {
    const q = new URLSearchParams(location.search).get('account');
    if (q === 'demo' || q === 'expired') lsSet(ACC_K.demo, q);
    if (q === 'off') lsSet(ACC_K.demo, null);
  } catch (e) {}
  return !!lsGet(ACC_K.demo);
}

// Who may use the app right now. open = accounts not switched on; trial = inside the 7 days; plus = subscribed; expired = 7 days over, no Plus.
function resolveAccess(i) {
  const trialEndsAt = i.firstSeen + i.trialDays * DAY, left = Math.max(0, trialEndsAt - i.now), daysLeft = Math.ceil(left / DAY);
  if (!i.enforced) return {state: 'open', daysLeft: 0, trialEndsAt, canUse: true};
  if (i.plus) return {state: 'plus', daysLeft: 0, trialEndsAt, canUse: true};
  if (left > 0) return {state: 'trial', daysLeft, trialEndsAt, canUse: true};
  return {state: 'expired', daysLeft: 0, trialEndsAt, canUse: false};
}
// the earliest real first-use time we know of; bad or future values are ignored
function earliestFirstSeen(now, ...ts) { const ok = ts.filter(t => typeof t === 'number' && isFinite(t) && t > 1.7e12 && t <= now); return ok.length ? Math.min(...ok) : now; }
function accessLabel(a) { return a.state === 'plus' ? 'Plus' : a.state === 'trial' ? (a.daysLeft <= 1 ? 'Trial: last day' : `Trial: ${a.daysLeft} days left`) : a.state === 'expired' ? 'Trial ended' : ''; }

const toUser = u => u ? {id: u.id, email: u.email || '', createdAt: u.created_at ? Date.parse(u.created_at) : Date.now()} : null;

// Supabase sign-in. The library is loaded from vendor/ only when accounts are switched on, so the page doesn't grow until then.
class SupabaseAuth {
  constructor() {
    this.kind = 'supabase'; this.google = !!ACCOUNT_KEYS.google;
    this.client = import(new URL('vendor/supabase.js', location.href).href).then(({createClient}) =>
      createClient(ACCOUNT_KEYS.supabaseUrl, ACCOUNT_KEYS.supabaseAnonKey, {auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: ACC_K.auth}}));
  }
  async current() { const sb = await this.client; const {data} = await sb.auth.getSession(); return toUser(data.session && data.session.user); }
  onChange(fn) { this.client.then(sb => sb.auth.onAuthStateChange((_e, s) => fn(toUser(s && s.user)))); }
  onRecovery(fn) { this.client.then(sb => sb.auth.onAuthStateChange(e => e === 'PASSWORD_RECOVERY' && fn())); }
  async sendCode(email) { const sb = await this.client; const {error} = await sb.auth.signInWithOtp({email, options: {shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname}}); if (error) throw new Error(error.message); }
  async verifyCode(email, code) { const sb = await this.client; const {data, error} = await sb.auth.verifyOtp({email, token: code.trim(), type: 'email'}); if (error || !data.user) throw new Error(error ? error.message : 'That code did not work.'); return toUser(data.user); }
  async signInWithGoogle() { const sb = await this.client; const {error} = await sb.auth.signInWithOAuth({provider: 'google', options: {redirectTo: location.origin + location.pathname}}); if (error) throw new Error(error.message); }
  async signInWithPassword(email, password) { const sb = await this.client; const {data, error} = await sb.auth.signInWithPassword({email, password}); if (error || !data.user) throw new Error(error && error.message === 'Invalid login credentials' ? 'That email and password don’t match.' : (error ? error.message : 'Sign-in failed.')); return toUser(data.user); }
  async signUp(email, password) { const sb = await this.client; const {data, error} = await sb.auth.signUp({email, password, options: {emailRedirectTo: location.origin + location.pathname}}); if (error) throw new Error(error.message); return data.session ? toUser(data.user) : null; }
  async resetPassword(email) { const sb = await this.client; const {error} = await sb.auth.resetPasswordForEmail(email, {redirectTo: location.origin + location.pathname}); if (error) throw new Error(error.message); }
  async setPassword(password) { const sb = await this.client; const {error} = await sb.auth.updateUser({password}); if (error) throw new Error(error.message); }
  async signOut() { const sb = await this.client; await sb.auth.signOut(); }
  async deleteAccount() { const sb = await this.client; const {error} = await sb.rpc('delete_my_account'); if (error) throw new Error(error.message || 'Could not delete the account. Please try again.'); await sb.auth.signOut(); }
  async trialStart() { const sb = await this.client, u = await this.current(); if (!u) return null; const {data} = await sb.from('profiles').select('trial_started_at').eq('id', u.id).maybeSingle(); return data && data.trial_started_at ? Date.parse(data.trial_started_at) : null; }
  async recordTrialStart(t) { const sb = await this.client, u = await this.current(); if (u) await sb.from('profiles').update({trial_started_at: new Date(t).toISOString()}).eq('id', u.id); }   // only ever moves earlier (a trigger in the database)
}

// Simulated accounts for preview links (?account=demo). Nothing leaves the phone.
class DemoAuth {
  constructor() { this.kind = 'demo'; this.google = true; this.fns = []; }
  async current() { try { return JSON.parse(lsGet(ACC_K.demoUser) || 'null'); } catch (e) { return null; } }
  onChange(fn) { this.fns.push(fn); }
  onRecovery() {}
  set(u) { lsSet(ACC_K.demoUser, u ? JSON.stringify(u) : null); for (const f of this.fns) f(u); }
  async sendCode(email) { if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a valid email address.'); }
  async verifyCode(email, code) { if (!/^\d{6}$/.test(code.trim())) throw new Error('Enter the 6-digit code (in demo mode any 6 digits work).'); const u = {id: 'demo-' + email, email, createdAt: Date.now()}; this.set(u); return u; }
  async signInWithPassword(email, password) { if (password.length < 8) throw new Error('That email and password don’t match.'); const u = {id: 'demo-' + email, email, createdAt: Date.now()}; this.set(u); return u; }
  async signUp(email, password) { await this.sendCode(email); if (password.length < 8) throw new Error('Use at least 8 characters.'); return this.signInWithPassword(email, password); }
  async resetPassword(email) { await this.sendCode(email); }
  async setPassword() {}
  async signInWithGoogle() { this.set({id: 'demo-google', email: 'you@gmail.example', createdAt: Date.now()}); }
  async signOut() { this.set(null); }
  async deleteAccount() { lsSet(ACC_K.demoPlus, null); this.set(null); }
  async trialStart() { return null; }
  async recordTrialStart() {}
}

const NO_SUB = {active: false, willRenew: false, expiresAt: null, store: null, manageUrl: null};

// The Plus subscription through RevenueCat Web Billing (Stripe underneath). The RevenueCat user id is the Supabase user id,
// so the subscription follows the account to any phone or computer.
class RevenueCatWeb {
  constructor() { this.kind = 'revenuecat-web'; this.rc = null; this.mod = null; }
  lib() { return this.mod || (this.mod = import(new URL('vendor/revenuecat.js', location.href).href)); }
  async identify(userId) {
    if (!userId) { this.rc = null; return; }
    const {Purchases} = await this.lib();
    if (Purchases.isConfigured()) { this.rc = Purchases.getSharedInstance(); if (this.rc.getAppUserId() !== userId) await this.rc.changeUser(userId); }
    else this.rc = Purchases.configure({apiKey: ACCOUNT_KEYS.revenueCatWebKey, appUserId: userId});
  }
  async status() {
    if (!this.rc) return NO_SUB;
    const info = await this.rc.getCustomerInfo(), e = info.entitlements.active[PLAN.entitlement];
    return e ? {active: true, willRenew: e.willRenew, expiresAt: e.expirationDate ? e.expirationDate.getTime() : null, store: e.store, manageUrl: info.managementURL || null} : NO_SUB;
  }
  async pkg() { if (!this.rc) return null; const all = await this.rc.getOfferings(), o = all.all[PLAN.offering] || all.current; return o ? (o.annual || o.availablePackages[0] || null) : null; }
  async price() { const p = await this.pkg().catch(() => null); const f = p && p.webBillingProduct && p.webBillingProduct.price && p.webBillingProduct.price.formattedPrice; return f ? f + ' / year' : null; }
  async buy(email) { const p = await this.pkg(); if (!p || !this.rc) throw new Error('The subscription is not available yet. Please try again later.'); await this.rc.purchase({rcPackage: p, customerEmail: email}); return (await this.status()).active; }
  async restore() { return this.status(); }
}

// Simulated store for preview links.
class DemoBilling {
  constructor() { this.kind = 'demo'; this.user = null; }
  async identify(id) { this.user = id; }
  async status() { const exp = Number(lsGet(ACC_K.demoPlus) || 0); return this.user && exp > Date.now() ? {active: true, willRenew: true, expiresAt: exp, store: 'demo', manageUrl: null} : NO_SUB; }
  async price() { return null; }
  async buy() { if (!this.user) throw new Error('Sign in first.'); lsSet(ACC_K.demoPlus, String(Date.now() + 365 * DAY)); return true; }
  async restore() { return this.status(); }
}

// The account store: who is signed in, whether they have Plus, and whether the app may be used.
class Account {
  constructor() {
    this.demo = accountDemo();
    const authOn = !!(ACCOUNT_KEYS.supabaseUrl && ACCOUNT_KEYS.supabaseAnonKey);
    this.auth = this.demo ? new DemoAuth() : authOn ? new SupabaseAuth() : null;
    this.billing = this.demo ? new DemoBilling() : this.auth && ACCOUNT_KEYS.revenueCatWebKey ? new RevenueCatWeb() : null;
    this.enabled = !!this.auth; this.enforced = !!(this.auth && this.billing);
    this.user = null; this.sub = NO_SUB; this.fns = []; this.serverTrial = null;
    // a remembered "has Plus" keeps a subscriber going offline or while the store is slow to answer
    try { const c = JSON.parse(lsGet(ACC_K.sub) || 'null'); if (c && c.active && (!c.expiresAt || c.expiresAt > Date.now())) this.sub = c; } catch (e) {}
    this.access = this.compute();
  }
  get trialKey() { return this.demo ? ACC_K.demoTrial : ACC_K.trial; }
  // when the 7 days started on this device: stamped the first time the paywall is in force, not before
  deviceTrialStart() {
    const now = Date.now();
    if (this.demo && lsGet(ACC_K.demo) === 'expired') return now - (PLAN.trialDays + 1) * DAY;
    let t = Number(lsGet(this.trialKey) || NaN);
    if (!isFinite(t) || t > now) { t = now; if (this.enforced) lsSet(this.trialKey, String(t)); }
    return t;
  }
  compute() { const now = Date.now(); return resolveAccess({now, firstSeen: earliestFirstSeen(now, this.deviceTrialStart(), this.serverTrial), trialDays: PLAN.trialDays, plus: this.sub.active, enforced: this.enforced}); }
  get label() { return accessLabel(this.access); }
  subscribe(fn) { this.fns.push(fn); fn(this); }
  emit() { this.access = this.compute(); for (const f of this.fns) f(this); }
  async init() {
    if (!this.auth) return;
    this.auth.onChange(u => this.setUser(u));
    await this.setUser(await this.auth.current().catch(() => null));
    setInterval(() => this.emit(), 60000);   // the trial can run out while the app is open
  }
  async setUser(u) {
    const changed = (u && u.id) !== (this.user && this.user.id); this.user = u;
    if (changed) {
      if (this.billing) await this.billing.identify(u ? u.id : null).catch(e => console.warn('[account] billing identify', e));
      this.serverTrial = null;
      if (u && this.auth) {   // keep the earliest start: a new phone or a cleared browser doesn't restart the 7 days for an account
        this.serverTrial = await this.auth.trialStart().catch(() => null);
        const mine = this.deviceTrialStart();
        if (this.enforced && (this.serverTrial == null || mine < this.serverTrial)) this.auth.recordTrialStart(mine).catch(() => {});
      }
    }
    await this.refresh();
  }
  async refresh() {
    if (this.billing && this.user) { try { this.sub = await this.billing.status(); } catch (e) { console.warn('[account] status', e); } }
    else if (!this.user) this.sub = NO_SUB;
    lsSet(ACC_K.sub, JSON.stringify(this.sub)); this.emit();
  }
  async buy() { if (!this.billing) throw new Error('Subscriptions are not available yet.'); const ok = await this.billing.buy(this.user && this.user.email); await this.refresh(); return ok; }
  async restore() { if (!this.billing) return; this.sub = await this.billing.restore(); await this.refresh(); }
  async signOut() { if (this.auth) await this.auth.signOut(); await this.setUser(null); }
  async deleteAccount() { if (this.auth) await this.auth.deleteAccount(); lsSet(ACC_K.sub, null); await this.setUser(null); }
}

// ---------- the account screens: sign-in, the account panel and the Plus paywall, in one dialog ----------
const accEsc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const accDate = t => new Date(t).toLocaleDateString(undefined, {month: 'long', day: 'numeric', year: 'numeric'});
class AccountUI {
  constructor(acct) {
    this.acct = acct; this.pane = 'account'; this.after = 'account'; this.email = ''; this.price = PLAN.priceLabel; this.busy = false; this.err = '';
    const chip = this.chip = document.createElement('button'); chip.id = 'acctChip'; chip.className = 'pill acct-chip'; chip.type = 'button';
    chip.addEventListener('click', () => this.open(acct.access.state === 'expired' ? 'paywall' : 'account'));
    const top = document.querySelector('header.top'), sp = document.getElementById('statusPill'); if (top) { const box = document.createElement('div'); box.className = 'top-r'; if (sp) top.insertBefore(box, sp); else top.append(box); box.append(chip); if (sp) box.append(sp); }
    // after the 7 days with no Plus: everything goes quiet and a lock sits over the bird; a tap on it opens the paywall
    const lock = this.lock = document.createElement('div'); lock.id = 'acctLock'; lock.hidden = true;
    lock.innerHTML = '<div class="acct-lockcard"><p class="acct-lockh">Your 7 free days are up</p><p class="acct-lockt">Keep chirpifi going with Plus, ' + accEsc(PLAN.priceLabel) + '.</p><button type="button" class="acct-lockbtn">See chirpifi Plus</button></div>';
    for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'click']) lock.addEventListener(ev, e => { e.stopPropagation(); if (ev === 'click') this.open('paywall'); });
    const stage = document.querySelector('.stage'); (stage || document.body).append(lock);
    const dlg = this.dlg = document.createElement('dialog'); dlg.id = 'acctDlg'; dlg.setAttribute('aria-labelledby', 'acct-h'); document.body.append(dlg);
    for (const ev of ['pointerdown', 'touchstart', 'mousedown']) dlg.addEventListener(ev, e => e.stopPropagation());
    dlg.addEventListener('click', e => {
      e.stopPropagation(); if (e.target === dlg) dlg.close();
      const b = e.target.closest('[data-act]'); if (b && !(b.tagName === 'BUTTON' && b.form && b.type === 'submit')) this.act(b.dataset.act);
    });
    dlg.addEventListener('submit', e => { e.preventDefault(); const s = e.submitter; const map = {email: 'password-in', otp: 'send', code: 'verify', delete: 'delete-now', forgot: 'reset', newpw: 'set-pw'}; this.act((s && s.dataset.act) || map[this.pane] || ''); });
    chip.hidden = !acct.enabled;
    acct.subscribe(() => this.sync());
    if (acct.auth) acct.auth.onRecovery(() => this.open('newpw'));
    if (acct.billing) acct.billing.price().then(p => { if (p) this.price = p; }).catch(() => {});
  }
  sync() {
    const a = this.acct, label = a.label || (a.user ? 'Account' : 'Sign in');
    this.chip.hidden = !a.enabled; this.chip.textContent = label; this.chip.dataset.state = a.access.state; this.chip.setAttribute('aria-label', 'Account: ' + label);
    const locked = !a.access.canUse; this.lock.hidden = !locked; document.body.classList.toggle('acct-locked', locked);
    if (locked !== !!window.CHIRPIFI_LOCK) { window.CHIRPIFI_LOCK = locked; try { applyVolume(); } catch (e) {} }
    if (this.dlg.open && !this.busy) this.render();
  }
  menuLabel() { const a = this.acct; return a.label ? 'Account · ' + a.label : a.user ? 'Account' : 'Sign in'; }
  open(p) { this.pane = p; this.err = ''; this.render(); if (!this.dlg.open) { (document.fullscreenElement || document.body).append(this.dlg); this.dlg.showModal(); } }
  paywall() { this.open('paywall'); }
  async act(a) {
    const acct = this.acct, auth = acct.auth, q = s => this.dlg.querySelector(s), val = s => (q(s) ? q(s).value : '');
    const run = async fn => { this.busy = true; this.err = ''; this.render(); try { await fn(); } catch (e) { this.err = e && e.message ? e.message : String(e); } this.busy = false; this.render(); };
    switch (a) {
      case 'close': return this.dlg.close();
      case 'signin': this.after = this.pane === 'paywall' ? 'buy' : 'account'; return this.open('email');
      case 'restore-signin': this.after = 'account'; return this.open('email');
      case 'password-in': case 'sign-up': {
        this.email = val('#acct-email').trim(); const pw = val('#acct-pw'), up = a === 'sign-up';
        return run(async () => {
          if (!this.email) throw new Error('Enter your email.');
          if (pw.length < 8) throw new Error(up ? 'Use at least 8 characters for your password.' : 'Enter your password.');
          const u = up ? await auth.signUp(this.email, pw) : await auth.signInWithPassword(this.email, pw);
          if (!u) { this.pane = 'confirm'; return; }
          await acct.refresh(); if (this.after === 'buy' && !acct.sub.active && acct.billing) await acct.buy();
          this.pane = 'account';
        });
      }
      case 'otp': this.email = (val('#acct-email') || this.email).trim(); return this.open('otp');
      case 'forgot': this.email = (val('#acct-email') || this.email).trim(); return this.open('forgot');
      case 'reset': this.email = val('#acct-email').trim(); return run(async () => { await auth.resetPassword(this.email); this.pane = 'confirm'; });
      case 'set-pw': { const pw = val('#acct-pw'); return run(async () => { if (pw.length < 8) throw new Error('Use at least 8 characters.'); await auth.setPassword(pw); this.pane = 'account'; }); }
      case 'send': this.email = val('#acct-email').trim(); return run(async () => { await auth.sendCode(this.email); this.pane = 'code'; });
      case 'resend': return run(() => auth.sendCode(this.email));
      case 'verify': { const code = val('#acct-code'); return run(async () => { await auth.verifyCode(this.email, code); await acct.refresh(); if (this.after === 'buy' && !acct.sub.active) await acct.buy(); this.pane = acct.sub.active || this.after !== 'buy' ? 'account' : 'paywall'; }); }
      case 'google': return run(async () => { await auth.signInWithGoogle(); if (this.after === 'buy' && !acct.sub.active && acct.user) await acct.buy(); this.pane = 'account'; });
      case 'buy': if (!acct.user) { this.after = 'buy'; return this.open('email'); } return run(async () => { if (await acct.buy()) this.pane = 'account'; });
      case 'paywall': return this.open('paywall');
      case 'account': return this.open('account');
      case 'restore': return run(async () => { await acct.restore(); if (!acct.sub.active) this.err = 'No active Plus subscription was found for this account.'; });
      case 'manage': if (acct.sub.manageUrl) window.open(acct.sub.manageUrl, '_blank', 'noopener'); return;
      case 'signout': return run(() => acct.signOut());
      case 'delete': return this.open('delete');
      case 'delete-now':
        if (val('#acct-del').trim().toUpperCase() !== 'DELETE') { this.err = 'Type DELETE to confirm.'; return this.render(); }
        return run(async () => { await acct.deleteAccount(); this.pane = 'account'; this.err = ''; });
    }
  }
  render() {
    const a = this.acct, s = a.access, P = accEsc(this.price);
    const err = this.err ? `<p class="acct-err" role="alert">${accEsc(this.err)}</p>` : '', dis = this.busy ? 'disabled' : '';
    const legal = '<p class="acct-legal"><a href="support.html" target="_blank">Support</a> · <a href="terms.html" target="_blank">Terms</a> · <a href="privacy.html" target="_blank">Privacy</a> · <a href="delete-data.html" target="_blank">Delete account</a></p>';
    const demo = a.demo ? '<p class="acct-demo">Demo mode: nothing is charged or sent. Add <code>?account=off</code> to the address to leave.</p>' : '';
    const google = a.auth && a.auth.google ? `<button type="button" data-act="google" ${dis}>Continue with Google</button>` : '';
    let h = '';
    if (this.pane === 'paywall') {
      const ended = s.state === 'expired';
      h = `<h3 id="acct-h">${ended ? 'Your 7 free days are up' : PLAN.name}</h3>
        <p class="acct-lead">${ended ? 'Keep chirpifi going with chirpifi Plus.' : s.state === 'trial' ? `You have full use for ${s.daysLeft} more day${s.daysLeft === 1 ? '' : 's'}.` : 'Everything in chirpifi, all year.'}</p>
        <p class="acct-price"><b>${P}</b> <span class="muted">less than a dollar a month</span></p>
        <ul class="acct-perks"><li>A bird that listens and answers your bird</li><li>Every bird, every act and song, all radio stations</li><li>Every scene and wearable, and the Mixer</li><li>No ads, ever</li></ul>
        ${err}
        <div class="acct-actions col">
          <button class="primary big" data-act="buy" ${dis}>${a.sub.active ? 'You have Plus' : 'Subscribe for ' + P}</button>
          ${a.user ? `<button data-act="restore" ${dis}>Restore purchase</button>` : `<button data-act="restore-signin" ${dis}>Already subscribed? Sign in</button>`}
          <button data-act="close" class="quiet">${ended ? 'Not now' : 'Close'}</button>
        </div>
        <p class="muted acct-small">Renews every year until you cancel. Cancel any time in your account; you keep Plus until the year ends.</p>${legal}${demo}`;
    } else if (this.pane === 'email') {
      h = `<h3 id="acct-h">Sign in or create an account</h3>
        <form class="acct-form"><label>Email <input id="acct-email" type="email" autocomplete="email" inputmode="email" required value="${accEsc(this.email)}" ${dis}></label>
        <label>Password <input id="acct-pw" type="password" autocomplete="current-password" required ${dis}></label>${err}
        <div class="acct-actions col"><button class="primary" data-act="password-in" ${dis}>Sign in</button><button data-act="sign-up" ${dis}>Create account</button>${google}
        <button type="button" data-act="otp" class="quiet">Email me a sign-in code instead</button><button type="button" data-act="forgot" class="quiet">Forgot password?</button><button type="button" data-act="close" class="quiet">Cancel</button></div></form>${legal}${demo}`;
    } else if (this.pane === 'forgot') {
      h = `<h3 id="acct-h">Reset your password</h3><p class="muted">We'll email you a link. Open it on this device to choose a new password.</p>
        <form class="acct-form"><label>Email <input id="acct-email" type="email" autocomplete="email" required value="${accEsc(this.email)}" ${dis}></label>${err}
        <div class="acct-actions col"><button class="primary" ${dis}>Email me a reset link</button><button type="button" data-act="signin" class="quiet">Back</button></div></form>`;
    } else if (this.pane === 'confirm') {
      h = `<h3 id="acct-h">Check your email</h3><p>We sent a link to <b>${accEsc(this.email)}</b>. Open it on this device to finish. Then you're signed in.</p>
        <div class="acct-actions col"><button type="button" data-act="close" class="primary">OK</button></div>`;
    } else if (this.pane === 'newpw') {
      h = `<h3 id="acct-h">Choose a new password</h3><form class="acct-form"><label>New password <input id="acct-pw" type="password" autocomplete="new-password" required ${dis}></label>${err}
        <div class="acct-actions col"><button class="primary" ${dis}>Save password</button></div></form>`;
    } else if (this.pane === 'otp') {
      h = `<h3 id="acct-h">Sign in with an email code</h3><p class="muted">We'll email you a 6-digit code. No password needed.</p>
        <form class="acct-form"><label>Email <input id="acct-email" type="email" autocomplete="email" inputmode="email" required value="${accEsc(this.email)}" ${dis}></label>${err}
        <div class="acct-actions col"><button class="primary" ${dis}>Email me a code</button>${google}<button type="button" data-act="signin" class="quiet">Use a password instead</button></div></form>${legal}${demo}`;
    } else if (this.pane === 'code') {
      h = `<h3 id="acct-h">Check your email</h3><p class="muted">We sent a code to <b>${accEsc(this.email)}</b>. Enter it here, or open the link in the email on this device.</p>
        <form class="acct-form"><label>6-digit code <input id="acct-code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="6" required ${dis}></label>${err}
        <div class="acct-actions col"><button class="primary" ${dis}>Sign in</button><button type="button" data-act="resend" ${dis}>Send it again</button><button type="button" data-act="otp" class="quiet">Use a different email</button></div></form>${demo}`;
    } else if (this.pane === 'delete') {
      h = `<h3 id="acct-h">Delete your account?</h3><p>This permanently deletes your chirpifi account and what we store for it. It can't be undone.</p>
        ${a.sub.active ? '<p class="acct-warn">Deleting your account does <b>not</b> cancel your subscription. Cancel it first in Manage subscription, or you may be charged again.</p>' : ''}
        <form class="acct-form"><label>Type DELETE to confirm <input id="acct-del" autocomplete="off" ${dis}></label>${err}
        <div class="acct-actions"><button type="button" data-act="account">Cancel</button><button class="danger" ${dis}>Delete account</button></div></form>`;
    } else {
      const status = s.state === 'plus' ? 'chirpifi Plus' + (a.sub.expiresAt ? `, ${a.sub.willRenew ? 'renews' : 'ends'} ${accDate(a.sub.expiresAt)}` : '')
        : s.state === 'trial' ? `Free trial: full use until ${accDate(s.trialEndsAt)}` : s.state === 'expired' ? 'Your 7 free days are over' : 'Full use, free for now. chirpifi Plus is coming soon.';
      h = `<h3 id="acct-h">Account</h3>
        ${a.user ? `<p class="acct-email">${accEsc(a.user.email)}</p>` : `<p class="muted">${a.billing ? 'Sign in to subscribe, or to use Plus on another phone or computer.' : 'Sign in to create your chirpifi account.'}</p>`}
        <p class="acct-status" data-state="${s.state}">${accEsc(status)}</p>${err}
        <div class="acct-actions col">
          ${s.state !== 'plus' && a.billing ? `<button class="primary" data-act="paywall" ${dis}>Get Plus · ${P}</button>` : ''}
          ${a.user ? '' : `<button data-act="restore-signin" ${dis}>Sign in</button>`}
          ${a.sub.active && a.sub.manageUrl ? `<button data-act="manage" ${dis}>Manage subscription</button>` : ''}
          ${a.user ? `<button data-act="restore" ${dis}>Restore purchase</button><button data-act="signout" ${dis}>Sign out</button><button data-act="delete" class="danger-quiet" ${dis}>Delete account</button>` : ''}
          <button data-act="close" class="quiet">Close</button>
        </div>${legal}${demo}`;
    }
    this.dlg.innerHTML = h;
    const f = this.dlg.querySelector('input'); if (f) f.focus();
  }
}
const ACCT = new Account(), ACCT_UI = new AccountUI(ACCT);
ACCT.init();
window.__chirpifiAccount = ACCT;
