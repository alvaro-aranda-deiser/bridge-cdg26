import { AccessScreen } from './AccessScreen';

/** The Access page in Jira settings > Apps. Jira shows it only to Jira administrators; the backend checks again. */
export function AccessAdminPage() {
  return (
    <main className="page">
      <AccessScreen />
    </main>
  );
}
