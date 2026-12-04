import type { AccessResponse } from '@contracts/user/access';
import Spinner from '@atlaskit/spinner';
import Tabs, { Tab, TabList, TabPanel } from '@atlaskit/tabs';
import { useEffect, useState } from 'react';
import { customersApi, getAccess, peopleApi } from './api/profile-api';
import { PeopleScreen } from './people/PeopleScreen';

const PEOPLE = (
  <PeopleScreen
    api={peopleApi}
    title="People"
    intro="Your teammates and their communication styles."
    emptyHint="No people match your filters."
    backLabel="People"
  />
);

/**
 * Bridge shell. Tabs follow what the backend says the caller may use, but that is only a convenience:
 * every resolver checks permissions again, so hiding a tab is never what protects the data.
 */
export function App() {
  const [access, setAccess] = useState<AccessResponse | null | 'loading'>('loading');

  useEffect(() => {
    getAccess()
      .then(setAccess)
      // Without an answer, show only what every user can see.
      .catch(() => setAccess(null));
  }, []);

  return (
    <main className="page">
      <header className="brand">
        <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
          <path d="M3 20 Q14 4 25 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="3" y1="20" x2="25" y2="20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <span className="brand-name">Bridge</span>
        <span className="brand-tagline">Write to people the way they read.</span>
      </header>
      {access === 'loading' && <Spinner label="Loading" />}
      {access !== 'loading' && !access?.isJsmAgent && PEOPLE}
      {access !== 'loading' && access?.isJsmAgent && (
        <Tabs id="bridge-tabs">
          <TabList>
            <Tab>People</Tab>
            <Tab>Customers</Tab>
          </TabList>
          <TabPanel>
            <div className="tab-body">{PEOPLE}</div>
          </TabPanel>
          <TabPanel>
            <div className="tab-body">
              <PeopleScreen
                api={customersApi}
                title="Customers"
                intro="Customers of the service desks where you are an agent, with the DISC profile to use when you write to them."
                emptyHint="No customers match your filters."
                backLabel="Customers"
              />
            </div>
          </TabPanel>
        </Tabs>
      )}
    </main>
  );
}
