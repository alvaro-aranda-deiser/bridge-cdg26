import { setGlobalTheme } from '@atlaskit/tokens/set-global-theme';
import { view } from '@forge/bridge';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AccessAdminPage } from './access/AccessAdminPage';
import { App } from './App';
import { ProjectCustomers } from './people/ProjectCustomers';
import { ErrorBoundary } from './ErrorBoundary';
import './styles.css';

// Load every token theme the Atlaskit components rely on (colour, spacing, typography, shape), then let the host
// product decide light or dark. Without the non-colour themes, components render with browser defaults.
void setGlobalTheme({
  colorMode: 'auto',
  light: 'light',
  dark: 'dark',
  spacing: 'spacing',
  typography: 'typography',
  shape: 'shape',
}).then(() => view.theme.enable());

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element not found');
}

// The same bundle serves three modules: the global page (the app), the Jira admin page (Access) and the project page
// (the customers of one JSM project).
const root = createRoot(container);
void view.getContext().then((context) => {
  const type: unknown = context.extension?.type;
  const project = context.extension?.project as { key?: string; type?: string } | undefined;
  const page =
    type === 'jira:adminPage' ? (
      <AccessAdminPage />
    ) : type === 'jira:projectPage' ? (
      <ProjectCustomers projectKey={project?.key} projectType={project?.type} />
    ) : (
      <App />
    );
  root.render(
    <StrictMode>
      <ErrorBoundary>{page}</ErrorBoundary>
    </StrictMode>,
  );
});
