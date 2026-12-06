import type { ProfileDetailDto } from '@contracts/profile/profile';
import Heading from '@atlaskit/heading';
import Lozenge from '@atlaskit/lozenge';
import { SOURCE_META, textsLabel } from './disc-meta';

type Basis = Pick<ProfileDetailDto, 'manuallyAdjusted' | 'textsAnalysed' | 'sources'>;

function metaOf(sourceId: string) {
  return SOURCE_META[sourceId] ?? { label: sourceId, singular: 'text', plural: 'texts', color: '#8590A2' };
}

/**
 * Why a profile looks the way it does: whether someone set it by hand and which texts the AI read, as one bar
 * split by source. Every text counts once here; the weights only matter for the confidence.
 */
export function ProfileBasis({ profile }: { profile: Basis }) {
  const sources = profile.sources.filter((source) => source.texts > 0);
  const total = sources.reduce((sum, source) => sum + source.texts, 0);
  const share = (texts: number) => Math.round((texts / total) * 100);

  return (
    <section className="card basis" aria-labelledby="basis-title">
      <div className="basis-head">
        <Heading size="small" id="basis-title">
          What this profile is based on
        </Heading>
        <span className="basis-badges">
          {profile.manuallyAdjusted && <Lozenge appearance="inprogress">Set manually</Lozenge>}
          {total > 0 && <Lozenge appearance="default">{textsLabel(total)} analysed</Lozenge>}
        </span>
      </div>

      {profile.manuallyAdjusted && (
        <p className="basis-manual">
          <strong>Set manually.</strong>{' '}
          {total > 0
            ? 'Someone adjusted this profile by hand, and the analysed texts below refine it without overwriting it.'
            : 'Someone set this profile by hand. No texts have been analysed for it yet.'}
        </p>
      )}

      {total > 0 ? (
        <>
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
        </>
      ) : (
        !profile.manuallyAdjusted && (
          <p className="muted">
            No data yet. Set the traits by hand, or let the automatic analysis read some texts.
          </p>
        )
      )}
    </section>
  );
}
