/** Round check (green) or cross (red) mark, drawn inline so it takes the exact colours of the design. */
export function DoDontIcon({ kind }: { kind: 'do' | 'avoid' }) {
  const isDo = kind === 'do';
  return (
    <svg className="do-dont-icon" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="10" fill={isDo ? '#22A06B' : '#C9372C'} />
      {isDo ? (
        <path d="M5.5 10.4 8.7 13.5 14.5 7" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M6.5 6.5 13.5 13.5M13.5 6.5 6.5 13.5" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}
