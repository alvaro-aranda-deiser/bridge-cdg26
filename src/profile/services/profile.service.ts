import { NotFoundError, ValidationError } from '../../shared/domain/errors';
import {
  COLORS,
  type ColorScores,
  type DiscColor,
  ALL_TRAITS,
  TRAITS_BY_COLOR,
  type TraitScores,
  colorScores,
  emptyTraits,
  MAX_TRAIT_POINTS,
  MIN_TRAIT_POINTS,
  TOTAL_POINTS,
  isValidObservedValue,
  isValidTraitValue,
  pointsFromObservation,
  aboveAverageColors,
  predominantColors,
  totalPoints,
} from './domain/disc';
import {
  ASSESSMENT_QUESTIONS,
  type AssessmentAnswer,
  type AssessmentQuestion,
  scoreAssessment,
} from './domain/assessment';
import { type AiObservation, blendPoints } from './domain/blend';
import { type GuidanceEntry, guidanceFor } from './domain/guidance';
import type { ChangeAuthor, Profile, ProfileMode, SourceTexts, SubjectKind } from './domain/profile';
import { type ProfileState, deriveState } from './domain/profile-state';
import type { AnalysisResetPort } from './ports/analysis-reset.port';
import type { Person, PersonDirectoryPort } from './ports/person-directory.port';
import type { ProfileRepository } from './ports/profile.repository';

export interface PersonRow {
  readonly accountId: string;
  readonly displayName: string;
  readonly avatarUrl?: string;
  readonly state: ProfileState;
  /** `null` while there is no data: the UI shows "no data", never zeros. */
  readonly scores: ColorScores | null;
  readonly predominant: DiscColor[];
  /** Colours over the average that are not predominant, highest first. */
  readonly aboveAverage: DiscColor[];
  /** Texts the AI has analysed, one each whatever their weight. */
  readonly textsAnalysed: number;
  /** Texts counted for the confidence: a page weighs less than a comment. */
  readonly textsRead: number;
  /** AUTOMATIC: built by the analysis. MANUAL: set by hand, the analysis leaves it alone. */
  readonly mode: ProfileMode;
  /** Whether this kind of profile can be built by the analysis at all (not yet for customers). */
  readonly automaticAvailable: boolean;
}

/** What the analysis needs to know about someone before reading their texts. */
export interface AnalysisState {
  readonly state: ProfileState;
  readonly textsRead: number;
  readonly mode: ProfileMode;
}

export interface ProfileDetail extends PersonRow {
  readonly traits: TraitScores;
  /** How to communicate with this person, one entry per predominant colour. Empty while there is no data. */
  readonly guidance: GuidanceEntry[];
  /** Where the analysed texts came from. In manual mode they are the ones kept aside, no longer in use. */
  readonly sources: SourceTexts[];
  /** In manual mode: whether what the analysis had calculated is kept aside, so switching back restores it. */
  readonly automaticKept: boolean;
}

export interface PeopleList {
  readonly rows: PersonRow[];
  /** True when the directory has more people than it listed, so the rows are only the first ones. */
  readonly truncated: boolean;
}

export interface ListPeopleFilter {
  readonly query?: string;
  readonly color?: DiscColor;
  /** Lists only this group (for customers, a JSM project key). The directory decides what it means and what is allowed. */
  readonly scope?: string;
}

export class ProfileService {
  constructor(
    private readonly profiles: ProfileRepository,
    private readonly directory: PersonDirectoryPort,
    private readonly now: () => Date,
    /** Whose profiles this instance manages: Jira users or JSM customers. */
    private readonly kind: SubjectKind = 'user',
    /** Forgets what the analysis read about a person. Without one (customers) there is nothing to forget. */
    private readonly analysis?: AnalysisResetPort,
  ) {}

  async listPeople(filter: ListPeopleFilter): Promise<PersonRow[]> {
    return (await this.browsePeople(filter)).rows;
  }

  /** The rows, and whether the directory left people out because there were more than it lists at once. */
  async browsePeople(filter: ListPeopleFilter): Promise<PeopleList> {
    const query = filter.query?.trim().toLowerCase();
    const listing = await this.directory.listPeople(filter.scope);
    const people = listing.people.filter((person) => !query || person.displayName.toLowerCase().includes(query));
    const ids = people.map((p) => p.accountId);
    const stored = await this.profiles.findMany(ids);
    const byId = new Map(stored.map((profile) => [profile.subjectId, profile]));
    const sources = await this.profiles.listSourceTexts(stored.map((profile) => profile.subjectId));

    const rows = people
      .map((person) => this.toRow(person, byId.get(person.accountId), sources.get(person.accountId) ?? []))
      .filter((row) => !filter.color || row.predominant.includes(filter.color))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
    return { rows, truncated: listing.truncated };
  }

  async getProfile(accountId: string): Promise<ProfileDetail> {
    const person = await this.requirePerson(accountId);
    const profile = await this.profiles.find(accountId);
    return this.toDetail(person, profile);
  }

  /** The self-assessment questions, as they are asked. */
  assessmentQuestions(): readonly AssessmentQuestion[] {
    return ASSESSMENT_QUESTIONS;
  }

  /**
   * Turns the answers of the assessment into traits for this person, without saving anything: the answers are
   * not kept, and the person (or whoever edits the profile) reviews the result and saves it through `setTraits`.
   */
  async scoreAssessment(accountId: string, answers: readonly AssessmentAnswer[]): Promise<TraitScores> {
    await this.requirePerson(accountId);
    return scoreAssessment(answers);
  }

  /**
   * Sets all twelve traits by hand. Only a profile in manual mode can be edited: switching the mode is an explicit
   * step, so nobody changes by hand a profile the analysis is still updating. Every profile shares the same total
   * of points, so the traits are rejected unless each is in range and they add up exactly to it; nothing is
   * partly saved. Each trait that changes is recorded in the history.
   */
  async setTraits(accountId: string, traits: TraitScores, actor: ChangeAuthor): Promise<ProfileDetail> {
    for (const trait of ALL_TRAITS) {
      const value = traits[trait];
      if (typeof value !== 'number' || !isValidTraitValue(value)) {
        throw new ValidationError(`${trait} must be a whole number from ${MIN_TRAIT_POINTS} to ${MAX_TRAIT_POINTS}`);
      }
    }
    const total = totalPoints(traits);
    if (total !== TOTAL_POINTS) {
      const gap = TOTAL_POINTS - total;
      throw new ValidationError(
        gap > 0 ? `${gap} points are still to assign: the traits must add up to ${TOTAL_POINTS}` : `${-gap} points over: the traits must add up to ${TOTAL_POINTS}`,
      );
    }
    const person = await this.requirePerson(accountId);

    const current = (await this.profiles.find(accountId)) ?? this.newProfile(accountId);
    if (current.mode !== 'MANUAL') {
      throw new ValidationError('Switch the profile to manual mode before adjusting its traits');
    }

    const at = this.now();
    const changed = ALL_TRAITS.filter((trait) => current.traits[trait] !== traits[trait]);
    if (changed.length > 0) {
      await this.profiles.save({ ...current, traits: { ...traits }, updatedAt: at });
      for (const trait of changed) {
        await this.profiles.appendChange({ subjectId: accountId, trait, from: current.traits[trait], to: traits[trait], author: actor, at });
      }
    }
    return this.toDetail(person, await this.profiles.find(accountId));
  }

  /**
   * Moves a profile between automatic and manual mode.
   *
   * To MANUAL: the traits stay as they are, as a starting point for the hand edits, and whatever the analysis had
   * calculated is kept aside unused, along with the counters of the texts behind it. The processed-text
   * bookkeeping is untouched, so those texts are never analysed twice.
   *
   * To AUTOMATIC: the hand-set traits are replaced by the ones kept aside (each change is recorded). When none
   * were kept (profiles that went manual before this was tracked) the profile is emptied and the analysis forgets
   * the person, so the next run reads their texts from the start.
   */
  async setMode(accountId: string, mode: ProfileMode, actor: ChangeAuthor): Promise<ProfileDetail> {
    if (mode !== 'AUTOMATIC' && mode !== 'MANUAL') throw new ValidationError(`Unknown mode: ${String(mode)}`);
    const person = await this.requirePerson(accountId);
    if (mode === 'AUTOMATIC' && !this.automaticAvailable) {
      throw new ValidationError('Automatic analysis is not available for this kind of profile');
    }

    const current = await this.profiles.find(accountId);
    const base = current ?? this.newProfile(accountId);
    if (base.mode === mode) return this.toDetail(person, current);

    const at = this.now();
    if (mode === 'MANUAL') {
      const kept = base.textsRead > 0 ? { automaticTraits: base.traits } : {};
      await this.profiles.save({ ...base, mode, ...kept, updatedAt: at });
      return this.toDetail(person, await this.profiles.find(accountId));
    }

    const restored = base.automaticTraits;
    if (!restored) {
      // Nothing was kept: start over. The analysis is reset first, as it is safe to repeat if the delete fails.
      if (base.textsRead > 0) await this.analysis?.forgetSubject(accountId);
      await this.profiles.remove(accountId);
      await this.recordChanges(accountId, base.traits, emptyTraits(), actor, at);
      return this.toDetail(person, undefined);
    }
    await this.profiles.save(automaticProfile(base, restored, at));
    await this.recordChanges(accountId, base.traits, restored, actor, at);
    return this.toDetail(person, await this.profiles.find(accountId));
  }

  /** Where each person stands in the NO_DATA → LEARNING → STABLE life cycle. People without a profile are NO_DATA. */
  async analysisStates(accountIds: readonly string[]): Promise<Map<string, AnalysisState>> {
    const stored = new Map((await this.profiles.findMany(accountIds)).map((profile) => [profile.subjectId, profile]));
    return new Map(
      accountIds.map((id) => {
        const profile = stored.get(id);
        return [
          id,
          {
            state: profile ? deriveState(profile) : 'NO_DATA',
            textsRead: profile?.textsRead ?? 0,
            mode: profile?.mode ?? this.defaultMode(),
          },
        ] as const;
      }),
    );
  }

  /**
   * Folds what the AI read in `evidence.texts` texts of one source, worth `textCount` once weighted, into a profile.
   * The texts themselves are never seen here. Only automatic profiles learn: a manual one, and a STABLE one, are
   * left alone and nothing is counted.
   */
  async applyAiObservation(
    accountId: string,
    observation: AiObservation,
    textCount: number,
    evidence: { readonly sourceId: string; readonly texts: number },
  ): Promise<{ applied: boolean; state: ProfileState }> {
    const current = (await this.profiles.find(accountId)) ?? this.newProfile(accountId);
    const before = deriveState(current);
    if (current.mode === 'MANUAL' || before === 'STABLE' || textCount <= 0) return { applied: false, state: before };

    for (const trait of ALL_TRAITS) {
      if (!isValidObservedValue(observation.traits[trait])) {
        throw new ValidationError(`Observed value for ${trait} must be an integer from 0 to 10`);
      }
    }

    // What the texts show, 0 to 10 per trait, becomes points before it is blended: profiles only hold points.
    const blended = blendPoints(current.traits, current.textsRead, pointsFromObservation(observation.traits), textCount);
    const traits = { ...current.traits };
    const at = this.now();
    for (const trait of ALL_TRAITS) {
      const next = blended[trait];
      if (next === current.traits[trait]) continue;
      traits[trait] = next;
      const color = COLORS.find((candidate) => TRAITS_BY_COLOR[candidate].some((key) => key === trait));
      const reason = color ? observation.reasons[color] : undefined;
      await this.profiles.appendChange({
        subjectId: accountId,
        trait,
        from: current.traits[trait],
        to: next,
        author: { type: 'ai' },
        ...(reason ? { reason } : {}),
        at,
      });
    }

    const updated: Profile = { ...automaticProfile(current, traits, at), textsRead: current.textsRead + textCount };
    await this.profiles.save(updated);
    await this.profiles.addSourceTexts(accountId, evidence.sourceId, evidence.texts, textCount);
    return { applied: true, state: deriveState(updated) };
  }

  private async requirePerson(accountId: string): Promise<Person> {
    const person = await this.directory.getPerson(accountId);
    if (!person) throw new NotFoundError(`Person not found: ${accountId}`);
    return person;
  }

  /** Whether the analysis can build profiles of this kind: Jira users yes, JSM customers not yet. */
  private get automaticAvailable(): boolean {
    return this.kind === 'user';
  }

  private defaultMode(): ProfileMode {
    return this.automaticAvailable ? 'AUTOMATIC' : 'MANUAL';
  }

  private newProfile(accountId: string): Profile {
    return {
      subjectId: accountId,
      kind: this.kind,
      traits: emptyTraits(),
      mode: this.defaultMode(),
      textsRead: 0,
      updatedAt: this.now(),
    };
  }

  /** Records each trait that differs between two sets, with the reason a mode switch gives. */
  private async recordChanges(
    accountId: string,
    from: TraitScores,
    to: TraitScores,
    actor: ChangeAuthor,
    at: Date,
  ): Promise<void> {
    for (const trait of ALL_TRAITS) {
      if (from[trait] === to[trait]) continue;
      await this.profiles.appendChange({
        subjectId: accountId,
        trait,
        from: from[trait],
        to: to[trait],
        author: actor,
        reason: 'Switched to automatic mode',
        at,
      });
    }
  }

  private toRow(person: Person, profile: Profile | undefined, sources: readonly SourceTexts[]): PersonRow {
    const state = profile ? deriveState(profile) : 'NO_DATA';
    const scores = profile && state !== 'NO_DATA' ? colorScores(profile.traits) : null;
    return {
      accountId: person.accountId,
      displayName: person.displayName,
      ...(person.avatarUrl ? { avatarUrl: person.avatarUrl } : {}),
      state,
      scores,
      predominant: scores ? predominantColors(scores) : [],
      aboveAverage: scores ? aboveAverageColors(scores) : [],
      textsAnalysed: sources.reduce((sum, source) => sum + source.texts, 0),
      textsRead: profile?.textsRead ?? 0,
      mode: profile?.mode ?? this.defaultMode(),
      automaticAvailable: this.automaticAvailable,
    };
  }

  private async toDetail(person: Person, profile: Profile | undefined): Promise<ProfileDetail> {
    const sources = (await this.profiles.listSourceTexts([person.accountId])).get(person.accountId) ?? [];
    const row = this.toRow(person, profile, sources);
    return {
      ...row,
      traits: profile?.traits ?? emptyTraits(),
      guidance: guidanceFor(row.predominant),
      sources,
      automaticKept: profile?.mode === 'MANUAL' && profile.automaticTraits !== undefined,
    };
  }
}

/** The profile as an automatic one: the traits come from the analysis and nothing is kept aside. */
function automaticProfile(profile: Profile, traits: TraitScores, at: Date): Profile {
  return {
    subjectId: profile.subjectId,
    kind: profile.kind,
    traits,
    mode: 'AUTOMATIC',
    textsRead: profile.textsRead,
    updatedAt: at,
  };
}
