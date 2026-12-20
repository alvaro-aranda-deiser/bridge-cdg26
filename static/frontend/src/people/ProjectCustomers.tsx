import EmptyState from '@atlaskit/empty-state';
import { useMemo } from 'react';
import { customersApiForProject } from '../api/profile-api';
import { BrandHeader } from '../BrandHeader';
import { PeopleScreen } from './PeopleScreen';

/**
 * The page Bridge adds to a JSM project: the DISC profiles of the customers of that project, and no others.
 * Who may see them is decided by the backend (only agents of the project); this page only narrows the list.
 */
export function ProjectCustomers({ projectKey, projectType }: { projectKey: string | undefined; projectType: string | undefined }) {
  const api = useMemo(() => (projectKey ? customersApiForProject(projectKey) : null), [projectKey]);
  // Service projects (and Customer Service Management ones) have customers; software and business projects do not.
  const isServiceProject = projectType === undefined || projectType === 'service_desk' || projectType === 'customer_service';

  return (
    <main className="page">
      <BrandHeader />
      {api && isServiceProject ? (
        <div className="tab-body">
          <PeopleScreen api={api} noun="customers" emptyHint="No customers to show. Only customers of this project with a portal account are listed." canEdit={() => true} />
        </div>
      ) : (
        <EmptyState
          header="Customer profiles are for service projects"
          description="Open this page from a Jira Service Management project to see its customers."
        />
      )}
    </main>
  );
}
