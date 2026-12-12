import type { ReactNode } from 'react';
import { DiscInfoButton } from './people/DiscPrimer';

/** The Bridge header shared by every page of the app: logo, name, tagline, the DISC primer, and optional actions on the right. */
export function BrandHeader({ actions }: { actions?: ReactNode }) {
  return (
    <header className="brand">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
        <path d="M3 20 Q14 4 25 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="3" y1="20" x2="25" y2="20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <div className="brand-title">
        <span className="brand-name">Bridge</span>
        <span className="brand-tagline">Communicate with people the way they expect, based on DISC</span>
        <DiscInfoButton />
      </div>
      <div className="brand-actions">{actions}</div>
    </header>
  );
}
