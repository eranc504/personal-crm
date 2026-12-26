import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { filterVisible } from './logic/visibility';
import type { Contact } from './types';
import { useCrm } from './store/useCrm';
import { useCalendar } from './store/useCalendar';
import { TodayScreen } from './ui/TodayScreen';
import { ContactCard } from './ui/ContactCard';
import { ContactForm } from './ui/ContactForm';
import { QuickAdd } from './ui/QuickAdd';
import { SettingsScreen } from './ui/SettingsScreen';
import { applyPrefs, loadPrefs, savePrefs, type Prefs } from './ui/prefs';
import { TabIcon } from './ui/TabIcon';
import { QuickLog } from './ui/QuickLog';
import { PreMeeting } from './ui/PreMeeting';
import { readLaunchAction } from './launchAction';
import { HOME, MODES, useNav, type Nav, type Tab } from './ui/useNav';
import { ALL_CONTACTS, ContactsScreen, type ListView } from './ui/ContactsScreen';

const TABS: { id: Tab; label: string }[] = [
  { id: 'today', label: 'היום' },
  { id: 'contacts', label: 'אנשי קשר' },
  { id: 'settings', label: 'הגדרות' },
];

/** Where the user was, so renewing the Google connection returns to the same place. */
const NAV = 'crm.nav';
function loadNav(): Nav {
  try {
    const n = JSON.parse(sessionStorage.getItem(NAV) ?? 'null');
    if (TABS.some((t) => t.id === n?.tab)) return { ...n, openId: n.openId ?? null, mode: MODES.includes(n.mode) ? n.mode : 'view' };
  } catch { /* start at Today */ }
  return HOME;
}

export function App() {
  document.documentElement.dir = 'rtl';
  document.documentElement.lang = 'he';
  const crm = useCrm();
  const calendar = useCalendar(crm.status === 'ready');
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs);
  useEffect(() => { applyPrefs(prefs); savePrefs(prefs); }, [prefs]);
  const visible = useMemo(() => filterVisible(crm.contacts, prefs), [crm.contacts, prefs]);
  const { nav, go, back, finish, selectTab } = useNav(loadNav);
  const { tab, openId, mode } = nav;
  const [listView, setListView] = useState<ListView>(ALL_CONTACTS);
  useEffect(() => { sessionStorage.setItem(NAV, JSON.stringify(nav)); }, [nav]);
  useEffect(() => {
    const action = readLaunchAction(location.search);
    if (!action) return;
    history.replaceState(null, '', location.pathname);
    finish(HOME);
    go({ tab: 'contacts', openId: null, mode: action === 'new-contact' ? 'add' : 'quicklog' });
  }, []);

  const cardOf = (c: Contact): Nav => ({ tab: 'contacts', openId: c.resourceName, mode: 'view' });
  const open = (c: Contact) => go(cardOf(c));
  // Saving to Google takes time: move on only if the user is still on the screen that saved.
  const shown = useRef(nav);
  shown.current = nav;
  const ifStillHere = (move: () => void) => { if (shown.current === nav) move(); };
  const current = crm.contacts.find((c) => c.resourceName === openId);

  let screen;
  if (crm.status !== 'signedOut' && tab !== 'settings' && mode === 'quicklog') {
    screen = <QuickLog key={openId ?? ''} contacts={visible} data={crm.data} preselected={current} addMeeting={crm.addMeeting} addFollowUp={crm.addFollowUp}
      onPick={(c) => go({ tab, openId: c.resourceName, mode: 'quicklog', picked: true })}
      onDone={(c) => { if (c && nav.picked) finish(cardOf(c), 1); else back(); }} onCancel={back} />;
  } else if (crm.status === 'signedOut' && tab !== 'settings') {
    screen = (
      <div class="card">
        <h1>CRM אישי</h1>
        <p>התחבר עם חשבון גוגל כדי לטעון את אנשי הקשר שלך.</p>
        <button class="primary" onClick={() => void crm.signIn()}>התחברות עם גוגל</button>
      </div>
    );
  } else if (tab === 'today') {
    screen = <TodayScreen contacts={visible} data={crm.data} onOpen={open} toggleFollowUp={crm.toggleFollowUp} onQuickLog={() => go({ tab, openId: null, mode: 'quicklog' })}
      calendar={calendar} onPrep={(c) => go({ ...cardOf(c), mode: 'prep' })} />;
  } else if (tab === 'settings') {
    screen = <SettingsScreen status={crm.status} lastSync={crm.lastSync} message={crm.message} contacts={crm.contacts} data={crm.data}
      signIn={() => void crm.signIn()} signOut={() => { crm.signOut(); calendar.clear(); }} calendar={{ ...calendar, connect: () => void calendar.connect() }} restoreItem={crm.restoreItem} restoreBackup={crm.restoreBackup} prefs={prefs} setPrefs={setPrefsState} labels={crm.labels.map((l) => l.name).sort((a, b) => a.localeCompare(b, 'he'))} />;
  } else if (mode === 'add') {
    screen = <QuickAdd existing={crm.contacts} onSave={crm.createContact} onDone={(c) => ifStillHere(() => { if (c) finish(cardOf(c)); else back(); })} />;
  } else if (current && mode === 'prep') {
    screen = <PreMeeting contact={current} data={crm.data} onBack={back} onToggle={crm.toggleFollowUp} onQuickLog={() => go({ ...nav, mode: 'quicklog' })} />;
  } else if (current && mode === 'edit') {
    screen = <ContactForm contact={current} allLabels={crm.labels.map((l) => l.name)}
      onSave={async (u) => { await crm.saveContact(u, current); ifStillHere(back); }} onCancel={back} />;
  } else if (current) {
    screen = <ContactCard key={current.resourceName} contact={current} data={crm.data}
      addMeeting={crm.addMeeting} addFollowUp={crm.addFollowUp} toggleFollowUp={crm.toggleFollowUp}
      addPoint={crm.addPoint} updateItem={crm.updateItem} removeItem={crm.removeItem} setEveryDays={crm.setEveryDays}
      onEdit={() => go({ ...nav, mode: 'edit' })} onBack={back} onQuickLog={() => go({ ...nav, mode: 'quicklog' })} onPrep={() => go({ ...nav, mode: 'prep' })}
      onDelete={() => { void crm.deleteContact(current.resourceName).then(() => ifStillHere(back)).catch(() => {}); }} />;
  } else {
    screen = <ContactsScreen contacts={visible} hiddenLabels={prefs.hiddenLabels} data={crm.data} view={listView} setView={setListView} onOpen={open} onAdd={() => go({ ...nav, mode: 'add' })} onQuickLog={() => go({ ...nav, mode: 'quicklog' })} />;
  }

  return (
    <div class="app">
      <main class="screen">
        {crm.message && tab !== 'settings' && <p class="banner">{crm.message}</p>}
        {crm.status === 'needsAuth' && tab !== 'settings' && <button class="primary" onClick={() => void crm.signIn()}>חיבור מחדש לגוגל</button>}
        {screen}
      </main>
      <nav class="tabs">
        {TABS.map((t) => (
          <button key={t.id} class={t.id === tab ? 'active' : ''} onClick={() => { if (t.id === 'contacts') setListView(ALL_CONTACTS); selectTab(t.id); }}>
            <TabIcon id={t.id} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
