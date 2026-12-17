import { createClient } from '@supabase/supabase-js';

const BASE = 'https://jpk-hash.github.io/damiancraft-downloads/site-assets/';
const LOGIN_ORIGINS = new Set(['https://damiancraft.com', 'https://www.damiancraft.com']);
const html = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const person = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg>';

export function validAuthConfig(config) {
  try {
    const key = config.publishableKey;
    const publicKey = typeof key === 'string' && (/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(key) || (key.split('.').length === 3 && JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role === 'anon'));
    const url = new URL(config.supabaseUrl);
    return config.enabled === true && url.protocol === 'https:' &&
      /^[a-z0-9-]+\.supabase\.co$/.test(url.hostname) && url.pathname === '/' &&
      !url.username && !url.password && !url.search && !url.hash &&
      publicKey && config.publishableKey.length >= 30 &&
      !config.publishableKey.startsWith('sb_secret_') && config.publishableKey.length < 4000;
  } catch { return false; }
}

export async function mountAccount({configURL = BASE + 'auth-config.json', clientFactory = createClient} = {}) {
  const button = document.querySelector('#account-button');
  if (!button || button.dataset.accountMounted) return;
  button.dataset.accountMounted = '1';
  let client, config, dialog, user = null, isAdmin = false, view = 'login', checking = false;
  let requestVersion = 0, busy = false, recovery = false, lastFocus, roleError = false, loading = true;
  const $ = selector => dialog?.querySelector(selector);

  function updateButton() {
    button.disabled = false;
    button.innerHTML = person + '<span>' + (user ? (isAdmin ? 'Admin' : 'Mein Konto') : 'Anmelden') + '</span>';
    button.dataset.accountState = user ? (isAdmin ? 'admin' : 'member') : 'guest';
  }
  function makeDialog() {
    if (dialog?.isConnected) return;
    dialog = document.createElement('dialog');
    dialog.className = 'account-dialog';
    dialog.id = 'account-dialog';
    dialog.setAttribute('aria-labelledby', 'account-title');
    dialog.addEventListener('close', () => lastFocus?.focus());
    dialog.addEventListener('click', e => {
      if (e.target.closest('[data-account-close]')) dialog.close();
      const target = e.target.closest('[data-account-view]');
      if (target && !busy) { view = target.dataset.accountView; render(); }
      if (e.target.closest('[data-account-logout]')) signOut();
      if (e.target.closest('[data-account-admin]')) adminOverview();
      if (e.target.closest('[data-account-check]')) refreshAccount().then(render);
    });
    dialog.addEventListener('submit', submit);
    document.body.append(dialog);
  }
  function show() {
    makeDialog();
    lastFocus = document.activeElement;
    view = recovery ? 'new-password' : user ? 'account' : 'login';
    render();
    if (!dialog.open) dialog.showModal();
  }
  function status(message, error = false) {
    const node = $('#account-status');
    if (node) { node.textContent = message; node.classList.toggle('is-error', error); }
  }
  function setBusy(value) {
    busy = value;
    dialog?.querySelector('form')?.setAttribute('aria-busy', String(value));
    dialog?.querySelectorAll('form button, form input, [data-account-view], [data-account-logout], [data-account-admin], [data-account-check]').forEach(n => n.disabled = value);
  }
  function render() {
    if (!dialog) return;
    const close = '<button class="account-close" type="button" data-account-close aria-label="Schließen">×</button>';
    let title = 'Willkommen bei Webgames', body = '';
    if (!LOGIN_ORIGINS.has(location.origin)) {
      title = 'Anmelden bei Webgames';
      body = '<p>Öffne Webgames auf damiancraft.com, um dich anzumelden.</p><a class="primary-button" href="https://damiancraft.com/">Zu Webgames</a>';
    } else if (!client) {
      title = loading ? 'Anmeldung wird geladen …' : 'Anmeldung wird eingerichtet';
      body = '<p>Konten sind hier noch nicht freigeschaltet. Du kannst alle Spiele weiterhin ohne Anmeldung spielen.</p>';
    } else if (view === 'account' && user) {
      title = isAdmin ? 'Dein Admin-Konto' : 'Dein Konto';
      body = '<p class="account-email">' + html(user.email) + '</p><span class="account-role">' + (isAdmin ? 'Administrator' : 'Spieler') + '</span>' +
        (roleError ? '<p>Deine Berechtigung konnte gerade nicht geprüft werden.</p><button type="button" class="account-secondary" data-account-check>Erneut prüfen</button>' : '') +
        (isAdmin ? '<button type="button" class="primary-button" data-account-admin>Adminbereich öffnen</button>' : '') +
        '<p>Die Spiele und ihre Spielstände funktionieren wie bisher auf deinem Gerät.</p><button type="button" class="account-secondary" data-account-logout>Abmelden</button>';
    } else if (view === 'admin') {
      title = 'Adminbereich';
      body = '<div id="admin-overview" aria-live="polite">Zugriff wird geprüft …</div><button type="button" class="account-secondary" data-account-view="account">Zurück zum Konto</button>';
    } else {
      const registering = view === 'signup', reset = view === 'reset', change = view === 'new-password';
      title = change ? 'Neues Passwort festlegen' : reset ? 'Passwort vergessen?' : registering ? 'Konto erstellen' : 'Anmelden';
      body = '<p>' + (reset ? 'Wir schicken dir einen Link zum Zurücksetzen.' : change ? 'Wähle ein neues Passwort für dein Konto.' : registering ? 'Dein eigenes Konto für Webgames. Spielen geht auch ohne Anmeldung.' : 'Schön, dass du wieder da bist.') + '</p>' +
        '<form id="account-form" data-mode="' + html(view) + '">' +
        (!change ? '<label for="account-email">E-Mail-Adresse</label><input id="account-email" name="email" type="email" inputmode="email" autocomplete="email" maxlength="254" required>' : '') +
        (!reset ? '<label for="account-password">Passwort</label><input id="account-password" name="password" type="password" autocomplete="' + (registering || change ? 'new-password' : 'current-password') + '" minlength="' + (registering || change ? '10' : '1') + '" maxlength="128" required>' + (registering || change ? '<small>Mindestens 10 Zeichen. Verwende ein eigenes Passwort.</small>' : '') : '') +
        '<button class="primary-button" type="submit">' + (change ? 'Passwort speichern' : reset ? 'Link anfordern' : registering ? 'Konto erstellen' : 'Anmelden') + '</button></form>' +
        (change ? '' : '<div class="account-links">' + (reset ? '<button type="button" data-account-view="login">Zurück zur Anmeldung</button>' : registering ? '<button type="button" data-account-view="login">Ich habe schon ein Konto</button>' : '<button type="button" data-account-view="signup">Konto erstellen</button><button type="button" data-account-view="reset">Passwort vergessen?</button>') + '</div>');
    }
    dialog.innerHTML = close + '<div class="account-symbol" aria-hidden="true">' + person + '</div><h2 id="account-title">' + title + '</h2>' + body + '<p id="account-status" class="account-status" role="status" aria-live="polite"></p>';
    busy = false;
  }
  function redirectURL() {
    // A fixed same-origin page, never a caller-supplied return URL.
    const url = new URL(location.pathname, location.origin);
    return url.href;
  }
  function errorText(error, mode) {
    if (error?.status === 429 || /rate|too many/i.test(error?.message || '')) return 'Zu viele Versuche. Bitte warte kurz und versuche es erneut.';
    if (/email not confirmed/i.test(error?.message || '')) return 'Bestätige zuerst deine E-Mail-Adresse über den Link in deinem Postfach.';
    if (mode === 'login' && (error?.status === 400 || error?.status === 422)) return 'Die Anmeldung hat nicht geklappt. Prüfe E-Mail-Adresse und Passwort.';
    return 'Das hat gerade nicht geklappt. Prüfe deine Verbindung und versuche es erneut.';
  }
  async function refreshAccount() {
    if (!client) return;
    const version = ++requestVersion;
    checking = true; isAdmin = false; roleError = false;
    try {
      const {data: sessionData} = await client.auth.getSession();
      if (!sessionData.session) { if (version === requestVersion) user = null; return; }
      // Fetch the authenticated user from the provider. Ignore client/user_metadata roles.
      const {data, error} = await client.auth.getUser();
      if (version !== requestVersion) return;
      if (error || !data.user) { user = null; return; }
      user = data.user;
      const result = await client.rpc('is_portal_admin');
      if (version !== requestVersion) return;
      roleError = !!result.error;
      isAdmin = !result.error && result.data === true;
    } catch { if (version === requestVersion) { isAdmin = false; roleError = true; } }
    finally { if (version === requestVersion) { checking = false; updateButton(); } }
  }
  async function submit(event) {
    if (event.target.id !== 'account-form') return;
    event.preventDefault();
    if (busy || !client || !event.target.reportValidity()) return;
    const mode = event.target.dataset.mode;
    const email = $('#account-email')?.value.trim();
    const password = $('#account-password')?.value;
    setBusy(true); status('Einen Moment …');
    try {
      if (mode === 'reset') {
        const result = await client.auth.resetPasswordForEmail(email, {redirectTo: redirectURL()});
        if (result.error) throw result.error;
        status('Wenn ein Konto zu dieser Adresse besteht, erhältst du eine E-Mail mit den nächsten Schritten.');
      } else if (mode === 'signup') {
        const result = await client.auth.signUp({email, password, options: {emailRedirectTo: redirectURL()}});
        if (result.error) throw result.error;
        $('#account-password').value = '';
        if (result.data.session) { await refreshAccount(); view = 'account'; render(); }
        else status('Prüfe dein E-Mail-Postfach und bestätige dein Konto. Falls du schon ein Konto hast, melde dich an.');
      } else if (mode === 'new-password') {
        const result = await client.auth.updateUser({password});
        if (result.error) throw result.error;
        recovery = false; await refreshAccount(); view = 'account'; render(); status('Dein Passwort wurde gespeichert.');
      } else {
        const result = await client.auth.signInWithPassword({email, password});
        if (result.error) throw result.error;
        await refreshAccount();
        if (!user) throw new Error('Session could not be verified');
        view = 'account'; render(); status('Du bist angemeldet.');
      }
    } catch (error) { status(errorText(error, mode), true); }
    finally { setBusy(false); }
  }
  async function signOut() {
    if (busy || !client) return;
    setBusy(true);
    try {
      const {error} = await client.auth.signOut({scope: 'local'});
      if (error) throw error;
      ++requestVersion; user = null; isAdmin = false; recovery = false;
      updateButton(); view = 'login'; render(); status('Du bist abgemeldet.');
    } catch { status('Abmelden hat gerade nicht geklappt. Bitte versuche es erneut.', true); }
    finally { setBusy(false); }
  }
  async function adminOverview() {
    if (busy || !client || !user) return;
    view = 'admin'; render(); setBusy(true);
    try {
      // The RPC itself checks owner privileges for every request.
      const {data, error} = await client.rpc('portal_admin_overview');
      if (error) throw error;
      const registered = Number(data?.registered_accounts), verified = Number(data?.verified_accounts);
      if (!Number.isSafeInteger(registered) || !Number.isSafeInteger(verified) || registered < 0 || verified < 0) throw new Error('Invalid overview');
      $('#admin-overview').innerHTML = '<p>Du bist als Administrator angemeldet.</p><div class="account-stats"><div><strong>' + registered + '</strong><span>Registrierte Konten</span></div><div><strong>' + verified + '</strong><span>Bestätigte Konten</span></div></div>';
    } catch {
      isAdmin = false; updateButton();
      const node = $('#admin-overview'); if (node) node.textContent = 'Kein Adminzugriff oder Verbindung unterbrochen. Bitte melde dich erneut an.';
    } finally { setBusy(false); }
  }
  button.addEventListener('click', show);
  try {
    const response = await fetch(configURL, {cache:'no-store', credentials:'omit'});
    if (!response.ok) throw new Error('Configuration unavailable');
    config = await response.json();
    if (!LOGIN_ORIGINS.has(location.origin) || !validAuthConfig(config)) { loading = false; updateButton(); if(dialog?.open)render(); return; }
    client = clientFactory(config.supabaseUrl, config.publishableKey, {auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'webgames-account-v1'}});
    client.auth.onAuthStateChange(event => {
      if (event === 'PASSWORD_RECOVERY') { recovery = true; setTimeout(show, 0); }
      // Never await another auth method while GoTrue holds its auth lock.
      if (['SIGNED_IN','SIGNED_OUT','TOKEN_REFRESHED','USER_UPDATED'].includes(event)) setTimeout(async () => {
        if (busy) return;
        await refreshAccount();
        if (dialog?.open && !busy && view === 'account') render();
      }, 0);
    });
    await refreshAccount();
    loading = false; if(dialog?.open)render();
  } catch { loading = false; updateButton(); if(dialog?.open)render(); }
  return {refresh: refreshAccount};
}
