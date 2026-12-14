import type { ReactNode } from 'react';
import { DiscInfoButton } from './people/DiscPrimer';

/** The Bridge header (the logo is `assets/logo/bridge-logo.svg`, inlined so no image request is needed) shared by every page of the app: logo, name, tagline, the DISC primer, and optional actions on the right. */
export function BrandHeader({ actions }: { actions?: ReactNode }) {
  return (
    <header className="brand">
      <svg className="brand-logo" width="32" height="32" viewBox="0 0 120 120" role="img" aria-label="Bridge">
        <rect width="120" height="120" rx="26" fill="#172B4D" />
        <g transform="translate(60 61) scale(0.66) translate(-60 -58)">
          <path d="M 18.00 60.00 A 42 42 0 0 1 30.30 30.30" fill="none" stroke="#579DFF" strokeWidth="22" />
          <path d="M 30.30 30.30 A 42 42 0 0 1 60.00 18.00" fill="none" stroke="#F87168" strokeWidth="22" />
          <path d="M 60.00 18.00 A 42 42 0 0 1 89.70 30.30" fill="none" stroke="#F5CD47" strokeWidth="22" />
          <path d="M 89.70 30.30 A 42 42 0 0 1 102.00 60.00" fill="none" stroke="#4BCE97" strokeWidth="22" />
          <circle cx="18" cy="60" r="11" fill="#579DFF" />
          <circle cx="102" cy="60" r="11" fill="#4BCE97" />
          <circle cx="18" cy="96" r="13" fill="#FFFFFF" />
          <circle cx="102" cy="96" r="13" fill="#FFFFFF" />
        </g>
      </svg>
      <div className="brand-title">
        <span className="brand-name">Bridge</span>
        <span className="brand-tagline">Communicate with people the way they expect, based on the DISC behaviour model</span>
        <DiscInfoButton />
      </div>
      <div className="brand-actions">{actions}</div>
    </header>
  );
}
