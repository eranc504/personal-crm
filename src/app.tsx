import { useEffect, useMemo, useState } from 'preact/hooks';
import { filterVisible } from './logic/visibility';
import type { Contact } from './types';
import { useCrm } from './store/useCrm';
import { useCalendar } from './store/useCalendar';
import { TodayScreen } from './ui/TodayScreen';
import { ContactsScreen } from './ui/ContactsScreen';
import { ContactCard } from './ui/ContactCard';
import { ContactForm } from './ui/ContactForm';
import { QuickAdd } from './ui/QuickAdd';
import { SettingsScreen } from './ui/SettingsScreen';
import { applyPrefs, loadPrefs, savePrefs, type Prefs } from './ui/prefs';
import { TabIcon } from './ui/TabIcon';
import { QuickLog } from './ui/QuickLog';
import { PreMeeting } from './ui/PreMeeting';
import { readLaunchAction } from './launchAction';

type Tab = 'today' | 'contacts' | 'settings';
const TABS: { id: Tab; label: string }[] = [
  { id: 'today', label: 'היום' },
  { id: 'contacts', label: 'אנשי קשר' },
  { id: 'settings', label: 'הגדרות' },
];

/** Where the user was, so renewing the Google connection returns to the same place. */
const NAV = 'crm.nav';
function loadNav(): { tab: Tab; openId: string | null } {
  try {
    const n = JSON.parse(sessionStorage.getItem(NAV) ?? 'null');
    if (TABS.some((t) => t.id === n?.tab)) return { tab: n.tab, openId: n.openId ?? null };
  } catch { /* start at Today */ }
  return { tab: 'today', openId: null };
}

export function App() {
  document.documentElement.dir = 'rtl';
  document.documentElement.lang = 'he';
  const crm = useCrm();
  const calendar = useCalendar(crm.status === 'ready');
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs);
  useEffect(() => { applyPrefs(prefs); savePrefs(prefs); }, [prefs]);
  const visible = useMemo(() => filterVisible(crm.contacts, prefs), [crm.contacts, prefs]);
  const [tab, setTab] = useState<Tab>(() => loadNav().tab);
  const [openId, setOpenId] = useState<string | null>(() => loadNav().openId);
  useEffect(() => { sessionStorage.setItem(NAV, JSON.stringify({ tab, openId })); }, [tab, openId]);
  const [mode, setMode] = useState<'view' | 'edit' | 'add' | 'quicklog' | 'prep'>('view');
  useEffect(() => {
    const action = readLaunchAction(location.search);
    if (!action) return;
    setTab('contacts');
    setMode(action === 'new-contact' ? 'add' : 'quicklog');
    history.replaceState(null, '', location.pathname);
  }, []);

  const open = (c: Contact) => { setOpenId(c.resourceName); setMode('view'); setTab('contacts'); };
  const current = crm.contacts.find((c) => c.resourceName === openId);
  const closeCard = () => { setOpenId(null); setMode('view'); };

  let screen;
  if (crm.status !== 'signedOut' && tab !== 'settings' && mode === 'quicklog') {
    screen = <QuickLog contacts={visible} data={crm.data} preselected={current} addMeeting={crm.addMeeting} addFollowUp={crm.addFollowUp}
      onDone={(c) => { if (c) { setOpenId(c.resourceName); setTab('contacts'); } setMode('view'); }} onCancel={() => setMode('view')} />;
  } else if (crm.status === 'signedOut' && tab !== 'settings') {
    screen = (
      <div class="card">
        <h1>CRM אישי</h1>
        <p>התחבר עם חשבון גוגל כדי לטעון את אנשי הקשר שלך.</p>
        <button class="primary" onClick={() => void crm.signIn()}>התחברות עם גוגל</button>
      </div>
    );
  } else if (tab === 'today') {
    screen = <TodayScreen contacts={visible} data={crm.data} onOpen={open} toggleFollowUp={crm.toggleFollowUp} onQuickLog={() => { setOpenId(null); setMode('quicklog'); }}
      calendar={calendar} onPrep={(c) => { setOpenId(c.resourceName); setTab('contacts'); setMode('prep'); }} />;
  } else if (tab === 'settings') {
    screen = <SettingsScreen status={crm.status} lastSync={crm.lastSync} message={crm.message} contacts={crm.contacts} data={crm.data}
      signIn={() => void crm.signIn()} signOut={() => { crm.signOut(); calendar.clear(); }} calendar={{ ...calendar, connect: () => void calendar.connect() }} restoreItem={crm.restoreItem} prefs={prefs} setPrefs={setPrefsState} labels={crm.labels.map((l) => l.name).sort((a, b) => a.localeCompare(b, 'he'))} />;
  } else if (mode === 'add') {
    screen = <QuickAdd existing={crm.contacts} onSave={crm.createContact} onDone={(c) => { if (c) setOpenId(c.resourceName); setMode('view'); }} />;
  } else if (current && mode === 'prep') {
    screen = <PreMeeting contact={current} data={crm.data} onBack={() => setMode('view')} onToggle={crm.toggleFollowUp} onQuickLog={() => setMode('quicklog')} />;
  } else if (current && mode === 'edit') {
    screen = <ContactForm contact={current} allLabels={crm.labels.map((l) => l.name)}
      onSave={async (u) => { await crm.saveContact(u, current); setMode('view'); }} onCancel={() => setMode('view')} />;
  } else if (current) {
    screen = <ContactCard contact={current} data={crm.data}
      addMeeting={crm.addMeeting} addFollowUp={crm.addFollowUp} toggleFollowUp={crm.toggleFollowUp}
      addPoint={crm.addPoint} removeItem={crm.removeItem} setEveryDays={crm.setEveryDays}
      onEdit={() => setMode('edit')} onBack={closeCard} onQuickLog={() => setMode('quicklog')} onPrep={() => setMode('prep')}
      onDelete={() => { void crm.deleteContact(current.resourceName).then(closeCard).catch(() => {}); }} />;
  } else {
    screen = <ContactsScreen contacts={visible} hiddenLabels={prefs.hiddenLabels} data={crm.data} onOpen={open} onAdd={() => setMode('add')} onQuickLog={() => setMode('quicklog')} />;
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
          <button key={t.id} class={t.id === tab ? 'active' : ''} onClick={() => { setTab(t.id); setMode('view'); if (t.id === 'contacts') closeCard(); }}>
            <TabIcon id={t.id} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
