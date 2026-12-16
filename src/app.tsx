import { useState } from 'preact/hooks';

type Tab = 'today' | 'contacts' | 'settings';
const TABS: { id: Tab; label: string }[] = [
  { id: 'today', label: 'היום' },
  { id: 'contacts', label: 'אנשי קשר' },
  { id: 'settings', label: 'הגדרות' },
];

export function App() {
  document.documentElement.dir = 'rtl';
  document.documentElement.lang = 'he';
  const [tab, setTab] = useState<Tab>('today');
  return (
    <div class="app">
      <main class="screen" data-tab={tab} />
      <nav class="tabs">
        {TABS.map((t) => (
          <button key={t.id} class={t.id === tab ? 'active' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
