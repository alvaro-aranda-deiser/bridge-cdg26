import type { ProfileDetailDto } from '@contracts/profile/profile';
import Heading from '@atlaskit/heading';
import Lozenge from '@atlaskit/lozenge';
import { SOURCE_META, textsLabel } from './disc-meta';

type Basis = Pick<ProfileDetailDto, 'mode' | 'automaticAvailable' | 'textsAnalysed' | 'sources'>;

function metaOf(sourceId: string) {
  return SOURCE_META[sourceId] ?? { label: sourceId, singular: 'text', plural: 'texts', color: '#8590A2' };
}

/** Which mode the profile is in and what that means, then the texts the AI read as one bar split by source. */
function ModeNote({ profile, total }: { profile: Basis; total: number }) {
  if (profile.mode === 'AUTOMATIC') {
    return (
      <p className="basis-mode">
        <strong>Automatic.</strong> The analysis builds and refines this profile from the texts below. To adjust the
        traits by hand, switch to manual mode: the analysis then stops updating this profile.
      </p>
    );
  }
  if (!profile.automaticAvailable) {
    return (
      <p className="basis-mode">
        <strong>Set by hand.</strong> Customers are not analysed yet, so their profile is whatever someone sets.
      </p>
    );
  }
  return (
    <p className="basis-mode basis-mode-manual">
      <strong>Manual.</strong> Someone set this profile by hand, so automatic analysis is off for it.{' '}
      {total > 0
        ? 'The texts analysed before are kept aside and not used. Switch to automatic to use them again.'
        : 'No texts have been analysed for it.'}
    </p>
  );
}

/**
 * Why a profile looks the way it does: its mode and which texts the AI read, as one bar split by source. Every
 * text counts once here; the weights only matter for the confidence.
 */
export function ProfileBasis({ profile }: { profile: Basis }) {
  const sources = profile.sources.filter((source) => source.texts > 0);
  const total = sources.reduce((sum, source) => sum + source.texts, 0);
  const share = (texts: number) => Math.round((texts / total) * 100);
  const manual = profile.mode === 'MANUAL';

  return (
    <section className="card basis" aria-labelledby="basis-title">
      <div className="basis-head">
        <Heading size="small" id="basis-title">
          What this profile is based on
        </Heading>
        <span className="basis-badges">
          {profile.automaticAvailable && (
            <Lozenge appearance={manual ? 'inprogress' : 'success'}>{manual ? 'Manual' : 'Automatic'}</Lozenge>
          )}
          {total > 0 && (
            <Lozenge appearance="default">
              {textsLabel(total)} {manual ? 'kept aside' : 'analysed'}
            </Lozenge>
          )}
        </span>
      </div>

      <ModeNote profile={profile} total={total} />

      {total > 0 && (
        <div className={manual ? 'basis-paused' : undefined}>
          <div
            className="basis-bar"
            role="img"
            aria-label={sources.map((source) => `${source.texts} ${metaOf(source.sourceId).label}`).join(', ')}
          >
            {sources.map((source) => (
              <span
                key={source.sourceId}
                className="basis-segment"
                style={{ flexGrow: source.texts, background: metaOf(source.sourceId).color }}
              />
            ))}
          </div>
          <ul className="basis-list">
            {sources.map((source) => {
              const meta = metaOf(source.sourceId);
              return (
                <li key={source.sourceId}>
                  <span className="basis-swatch" style={{ background: meta.color }} aria-hidden="true" />
                  <span className="basis-label">{meta.label}</span>
                  <span className="basis-count">{source.texts}</span>
                  <span className="basis-share muted small">{share(source.texts)}%</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {total === 0 && !manual && <p className="muted">No texts analysed yet. The next analysis run will read some.</p>}
    </section>
  );
}
