import type { AccessResponse } from '@contracts/user/access';
import type { SettingsDto } from '@contracts/settings/settings';
import EmptyState from '@atlaskit/empty-state';
import Spinner from '@atlaskit/spinner';
import Tabs, { Tab, TabList, TabPanel } from '@atlaskit/tabs';
import { type ReactNode, useEffect, useState } from 'react';
import { getAccess, peopleApi } from './api/profile-api';
import { getSettings } from './api/settings-api';
import { BrandHeader } from './BrandHeader';
import { PeopleScreen } from './people/PeopleScreen';
import { ProgressScreen } from './progress/ProgressScreen';
import { SettingsScreen } from './settings/SettingsScreen';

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
  // Changing tab starts People again from its table, never from the last profile opened.
  const [visit, setVisit] = useState(0);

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
          key={`people-${visit}`}
          api={peopleApi}
          emptyHint="No people match your filters."
          canEdit={canEditPerson}
        />
      ),
    });
    sections.push({ label: 'My progress', content: <ProgressScreen /> });
    if (isAdmin && settings) {
      sections.push({ label: 'Settings', content: <SettingsScreen settings={settings} onChanged={setSettings} /> });
    }
  }

  return (
    <main className="page">
      <BrandHeader
        actions={
          role !== 'NONE' && settings ? (
            <span className="status-pill">
              <span className={settings.aiTuningEnabled ? 'status-dot status-dot-on' : 'status-dot'} />
              {settings.aiTuningEnabled ? 'AI analysis on' : 'AI analysis off'}
            </span>
          ) : null
        }
      />
      {access === 'loading' && <Spinner label="Loading" />}
      {access !== 'loading' && role === 'NONE' && (
        <EmptyState
          header="You do not have access to Bridge"
          description="Ask a Bridge admin to add one of your Jira groups to Bridge, then reload this page."
        />
      )}
      {access !== 'loading' && role !== 'NONE' && (
        <Tabs id="bridge-tabs" onChange={() => setVisit((current) => current + 1)}>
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
