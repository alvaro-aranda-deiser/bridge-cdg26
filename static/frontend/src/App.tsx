import type { AccessResponse } from '@contracts/user/access';
import type { SettingsDto } from '@contracts/settings/settings';
import EmptyState from '@atlaskit/empty-state';
import Spinner from '@atlaskit/spinner';
import Tabs, { Tab, TabList, TabPanel } from '@atlaskit/tabs';
import { type ReactNode, useEffect, useState } from 'react';
import { customersApi, getAccess, peopleApi } from './api/profile-api';
import { getSettings } from './api/settings-api';
import { DiscGuideButton } from './people/DiscPrimer';
import { PeopleScreen } from './people/PeopleScreen';
import { ProgressScreen } from './progress/ProgressScreen';
import { SettingsScreen } from './settings/SettingsScreen';

const CUSTOMERS = (
  <PeopleScreen
    api={customersApi}
    title="Customers"
    intro="Customers of the service desks where you are an agent, with the DISC profile to use when you communicate with them."
    emptyHint="No customers match your filters."
    backLabel="Customers"
    canEdit={() => true}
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
      .then((answer) => {
        setAccess(answer);
        // Someone with no access gets nothing else: the backend would refuse it anyway.
        if (answer.role !== 'NONE') {
          getSettings()
            .then(setSettings)
            .catch(() => setSettings(null));
        }
      })
      // Without an answer, show nothing that needs a permission.
      .catch(() => setAccess(null));
  }, []);

  const role = access === 'loading' || access === null ? 'NONE' : access.role;
  const isAdmin = role === 'ADMIN';
  // Admins change anyone; users only themself. The backend checks again on every change.
  const canEditPerson = (accountId: string) => isAdmin || (access !== 'loading' && access?.accountId === accountId);

  const sections: Section[] = [];
  if (role !== 'NONE') {
    sections.push({
      label: 'People',
      content: (
        <PeopleScreen
          api={peopleApi}
          title="People"
          intro="Your teammates and their communication styles."
          emptyHint="No people match your filters."
          backLabel="People"
          canEdit={canEditPerson}
        />
      ),
    });
    if (access !== 'loading' && access?.isJsmAgent) sections.push({ label: 'Customers', content: CUSTOMERS });
    sections.push({ label: 'My progress', content: <ProgressScreen /> });
    if (isAdmin && settings) {
      sections.push({ label: 'Settings', content: <SettingsScreen settings={settings} onChanged={setSettings} /> });
    }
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
          {role !== 'NONE' && settings && (
            <span className="status-pill">
              <span className={settings.aiTuningEnabled ? 'status-dot status-dot-on' : 'status-dot'} />
              {settings.aiTuningEnabled ? 'AI analysis on for everyone' : 'AI analysis off'}
            </span>
          )}
        </div>
      </header>
      {access === 'loading' && <Spinner label="Loading" />}
      {access !== 'loading' && role === 'NONE' && (
        <EmptyState
          header="You do not have access to Bridge"
          description="Ask a Bridge admin to add one of your Jira groups to Bridge, then reload this page."
        />
      )}
      {access !== 'loading' && role !== 'NONE' && (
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
