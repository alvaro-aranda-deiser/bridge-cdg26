import SectionMessage from '@atlaskit/section-message';
import { Component, type ErrorInfo, type ReactNode } from 'react';

/** Last line of defence: a render failure shows its message instead of leaving the page blank. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Bridge UI error', error, info.componentStack);
  }

  override render() {
    if (this.state.error) {
      return (
        <SectionMessage appearance="error" title="Something went wrong showing Bridge">
          <p>{this.state.error.message}</p>
        </SectionMessage>
      );
    }
    return this.props.children;
  }
}
