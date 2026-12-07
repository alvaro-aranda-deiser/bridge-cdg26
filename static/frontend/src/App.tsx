import type { AccessResponse } from '@contracts/user/access';
import type { SettingsDto } from '@contracts/settings/settings';
import Spinner from '@atlaskit/spinner';
import Tabs, { Tab, TabList, TabPanel } from '@atlaskit/tabs';
import { type ReactNode, useEffect, useState } from 'react';
import { customersApi, getAccess, peopleApi } from './api/profile-api';
import { getSettings } from './api/settings-api';
import { DiscGuideButton } from './people/DiscPrimer';
import { PeopleScreen } from './people/PeopleScreen';
import { ProgressScreen } from './progress/ProgressScreen';
import { SettingsScreen } from './settings/SettingsScreen';

const PEOPLE = (
  <PeopleScreen
    api={peopleApi}
    title="People"
    intro="Your teammates and their communication styles."
    emptyHint="No people match your filters."
    backLabel="People"
  />
);

const CUSTOMERS = (
  <PeopleScreen
    api={customersApi}
    title="Customers"
    intro="Customers of the service desks where you are an agent, with the DISC profile to use when you communicate with them."
    emptyHint="No customers match your filters."
    backLabel="Customers"
  />
);

interface Section {
  readonly label: string;
  readonly content: ReactNode;
}

/**
 * Bridge shell. Tabs follow what the backend says the caller may use, but that is only a convenience:
 * every resolver checks permissions again, so hiding a tab is never what protects the data.
 */
export function App() {
  const [access, setAccess] = useState<AccessResponse | null | 'loading'>('loading');
  const [settings, setSettings] = useState<SettingsDto | null>(null);

  useEffect(() => {
    getAccess()
      .then(setAccess)
      // Without an answer, show only what every user can see.
      .catch(() => setAccess(null));
    getSettings()
      .then(setSettings)
      .catch(() => setSettings(null));
  }, []);

  const sections: Section[] = [{ label: 'People', content: PEOPLE }];
  if (access !== 'loading' && access?.isJsmAgent) sections.push({ label: 'Customers', content: CUSTOMERS });
  sections.push({ label: 'My progress', content: <ProgressScreen /> });
  if (access !== 'loading' && access?.isBridgeAdmin && settings) {
    sections.push({ label: 'Settings', content: <SettingsScreen settings={settings} onChanged={setSettings} /> });
  }

  return (
    <main className="page">
      <header className="brand">
        <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
          <path d="M3 20 Q14 4 25 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="3" y1="20" x2="25" y2="20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <span className="brand-name">Bridge</span>
        <span className="brand-tagline">Communicate with people the way they expect.</span>
        <div className="brand-actions">
          <DiscGuideButton />
          {settings && (
            <span className="status-pill">
              <span className={settings.aiTuningEnabled ? 'status-dot status-dot-on' : 'status-dot'} />
              {settings.aiTuningEnabled ? 'AI tuning on for everyone' : 'AI tuning off'}
            </span>
          )}
        </div>
      </header>
      {access === 'loading' && <Spinner label="Loading" />}
      {access !== 'loading' && (
        <Tabs id="bridge-tabs">
          <TabList>
            {sections.map((section) => (
              <Tab key={section.label}>{section.label}</Tab>
            ))}
          </TabList>
          {sections.map((section) => (
            <TabPanel key={section.label}>
              <div className="tab-body">{section.content}</div>
            </TabPanel>
          ))}
        </Tabs>
      )}
    </main>
  );
}
