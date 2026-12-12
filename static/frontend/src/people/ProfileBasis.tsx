import type { ProfileDetailDto } from '@contracts/profile/profile';
import type { ReactNode } from 'react';
import { SOURCE_META, textsLabel } from './disc-meta';

type Basis = Pick<ProfileDetailDto, 'mode' | 'automaticAvailable' | 'textsAnalysed' | 'sources'>;

function metaOf(sourceId: string) {
  return SOURCE_META[sourceId] ?? { label: sourceId, singular: 'text', plural: 'texts', color: '#8590A2' };
}

/** Product marks for each source, as small inline SVGs (24 x 24) so nothing loads from outside the app. */
const ICON_PATHS: Record<string, { fill: string; d: string }> = {
  'jira-comments': {
    fill: '#1868DB',
    d: 'M11.571 11.513H0a5.218 5.218 0 0 0 5.232 5.215h2.13v2.057A5.215 5.215 0 0 0 12.575 24V12.518a1.005 1.005 0 0 0-1.005-1.005zm5.723-5.756H5.736a5.215 5.215 0 0 0 5.215 5.214h2.129v2.058a5.218 5.218 0 0 0 5.215 5.214V6.758a1.001 1.001 0 0 0-1.001-1.001zM23.013 0H11.455a5.215 5.215 0 0 0 5.215 5.215h2.129v2.057A5.215 5.215 0 0 0 24 12.483V1.005A1.001 1.001 0 0 0 23.013 0Z',
  },
  'confluence-pages': {
    fill: '#1868DB',
    d: 'M.87 18.257c-.248.382-.53.875-.763 1.245a.764.764 0 0 0 .255 1.04l4.965 3.054a.764.764 0 0 0 1.058-.26c.199-.332.454-.763.733-1.221 1.967-3.247 3.945-2.853 7.508-1.146l4.957 2.337a.764.764 0 0 0 1.028-.382l2.364-5.346a.764.764 0 0 0-.382-1c-1.046-.49-3.123-1.466-4.985-2.364C9.93 10.832 4.904 11.058.87 18.257ZM23.131 5.743c.249-.405.531-.875.764-1.25a.764.764 0 0 0-.256-1.034L18.675.404a.764.764 0 0 0-1.058.26c-.195.335-.451.763-.734 1.225-1.978 3.263-3.931 2.853-7.501 1.142L4.462.707a.764.764 0 0 0-1.028.382L1.07 6.435a.764.764 0 0 0 .382 1c1.04.49 3.118 1.466 4.98 2.364 6.619 3.138 11.646 2.912 16.699-4.056Z',
  },
  'loom-transcripts': {
    fill: '#625DF5',
    d: 'M24 10.664h-6.396l5.539-3.2-1.336-2.312-5.539 3.2 3.198-5.538-2.312-1.336-3.198 5.538V0h-2.672v6.396L8.067.857 5.755 2.193l3.198 5.538-5.539-3.2L2.078 6.843l5.539 3.198H.222v2.672h6.395l-5.539 3.198 1.336 2.313 5.539-3.2-3.198 5.54 2.312 1.335 3.198-5.538V24h2.672v-6.396l3.198 5.538 2.312-1.336-3.198-5.538 5.539 3.198 1.336-2.312-5.539-3.198H24z',
  },
};

function SourceIcon({ sourceId }: { sourceId: string }) {
  const icon = ICON_PATHS[sourceId];
  return (
    <svg className="basis-icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      {icon ? (
        <path d={icon.d} fill={icon.fill} />
      ) : (
        // Service Management: a ticket, since it has no mark of its own in this set.
        <path
          d="M3 6h18a1 1 0 0 1 1 1v3a2 2 0 0 0 0 4v3a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-3a2 2 0 0 0 0-4V7a1 1 0 0 1 1-1Zm6 3v6h2V9H9Zm4 0v6h2V9h-2Z"
          fill="#2898BD"
        />
      )}
    </svg>
  );
}

/** Which mode the profile is in and what that means, in a neutral box. */
function ModeNote({ profile, total }: { profile: Basis; total: number }): ReactNode {
  if (profile.mode === 'AUTOMATIC') {
    return (
      <p className="basis-mode">
        Bridge builds and refines this profile from the texts below. If you switch to manual mode, Bridge stops
        updating it.
      </p>
    );
  }
  if (!profile.automaticAvailable) {
    return (
      <p className="basis-mode">Customers are not analysed yet, so their profile is whatever someone sets by hand.</p>
    );
  }
  return (
    <p className="basis-mode">
      This profile was set by hand, so Bridge doesn't update it.
      {total > 0
        ? ` The ${total} ${total === 1 ? 'text' : 'texts'} analysed before ${total === 1 ? 'is' : 'are'} on hold. Switch to automatic to use ${total === 1 ? 'it' : 'them'} again.`
        : ' No texts have been analysed for it.'}
    </p>
  );
}

/**
 * Why a profile looks the way it does: its mode and which texts the AI read, one row per source from most to fewest.
 * Every text counts once here; the weights only matter for the data reliability.
 */
export function ProfileBasis({ profile }: { profile: Basis }) {
  const sources = profile.sources.filter((source) => source.texts > 0).sort((a, b) => b.texts - a.texts);
  const total = sources.reduce((sum, source) => sum + source.texts, 0);
  const share = (texts: number) => Math.round((texts / total) * 100);
  const manual = profile.mode === 'MANUAL';

  return (
    <section className="card basis" aria-labelledby="basis-title">
      <div className="basis-head">
        <h3 className="card-title" id="basis-title">
          What this profile is based on
        </h3>
        {total > 0 && (
          <span className="basis-label-tag">
            {textsLabel(total)} {manual ? 'on hold' : 'analysed'}
          </span>
        )}
      </div>

      <ModeNote profile={profile} total={total} />

      {total > 0 && (
        <ul className="basis-list">
          {sources.map((source) => {
            const meta = metaOf(source.sourceId);
            return (
              <li key={source.sourceId}>
                <div className="basis-row-head">
                  <SourceIcon sourceId={source.sourceId} />
                  <span className="basis-label">{meta.label}</span>
                  <span className="basis-figures">
                    <strong>{source.texts}</strong>
                    <span className="muted basis-share">{share(source.texts)}%</span>
                  </span>
                </div>
                <div
                  className="basis-track"
                  role="img"
                  aria-label={`${meta.label}: ${source.texts} texts, ${share(source.texts)}%`}
                >
                  <div className="basis-fill" style={{ width: `${share(source.texts)}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {total === 0 && !manual && <p className="muted">No texts analysed yet. The next analysis run will read some.</p>}
    </section>
  );
}
