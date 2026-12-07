import type { AccessPolicyDto, GroupDto } from '@contracts/access/access-policy';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import { useEffect, useState } from 'react';
import { getAccessPolicy, setAccessPolicy } from '../api/access-api';
import { GroupPicker } from './GroupPicker';

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

/** Administration of who runs Bridge and who may use it, by Jira group. For Jira administrators, on the Jira admin page. */
export function AccessScreen() {
  const [policy, setPolicy] = useState<AccessPolicyDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getAccessPolicy()
      .then(setPolicy)
      .catch((cause: unknown) => setError(messageOf(cause)));
  }, []);

  const save = (change: { adminGroups?: GroupDto[]; userGroups?: GroupDto[] }) => {
    if (!policy) return;
    setBusy(true);
    setError(null);
    setAccessPolicy({ adminGroups: policy.adminGroups, userGroups: policy.userGroups, ...change })
      .then(setPolicy)
      .catch((cause: unknown) => setError(messageOf(cause)))
      .finally(() => setBusy(false));
  };

  return (
    <>
      <div className="page-head">
        <p className="page-intro">
          Choose which Jira groups run Bridge and which may use it. People in none of these groups cannot open Bridge.
        </p>
      </div>
      {error && (
        <div className="banner">
          <SectionMessage appearance="error" title="Could not update access">
            <p>{error}</p>
          </SectionMessage>
        </div>
      )}
      {!policy && !error && <Spinner label="Loading access" />}
      {policy && (
        <>
          {!policy.updatedBy && (policy.adminGroups.length > 0 || policy.userGroups.length > 0) && (
            <div className="banner">
              <SectionMessage appearance="information" title="Bridge works out of the box">
                <p>
                  These are the default groups, chosen from your Jira groups: change them if you want a narrower
                  circle.
                </p>
              </SectionMessage>
            </div>
          )}
          {policy.adminGroups.length === 0 && policy.userGroups.length === 0 && (
            <div className="banner">
              <SectionMessage appearance="information" title="Nobody can use Bridge for now">
                <p>Add the groups of the people who should use it.</p>
              </SectionMessage>
            </div>
          )}
          <section className="card settings-card" aria-labelledby="admins-title">
            <h3 id="admins-title" className="settings-title">
              Bridge admins
            </h3>
            <p className="settings-text">
              Members of these groups open Bridge, can edit any profile and change Settings. Only Jira administrators manage this page.
            </p>
            <GroupPicker
              id="admin-groups-search"
              label="Bridge admins"
              groups={policy.adminGroups}
              busy={busy}
              onChange={(adminGroups) => save({ adminGroups })}
            />
          </section>
          <section className="card settings-card" aria-labelledby="users-title">
            <h3 id="users-title" className="settings-title">
              Bridge users
            </h3>
            <p className="settings-text">
              Members of these groups open Bridge and see everyone. They can change only their own profile, never
              Settings or anyone else&apos;s profile.
            </p>
            <GroupPicker
              id="user-groups-search"
              label="Bridge users"
              groups={policy.userGroups}
              busy={busy}
              onChange={(userGroups) => save({ userGroups })}
            />
          </section>
        </>
      )}
    </>
  );
}
