import { NotFoundError, ValidationError } from '../../shared/domain/errors';
import {
  COLORS,
  type ColorScores,
  type DiscColor,
  ALL_TRAITS,
  TRAITS_BY_COLOR,
  type TraitKey,
  type TraitScores,
  colorScores,
  emptyTraits,
  isTraitKey,
  isValidTraitValue,
  predominantColors,
} from './domain/disc';
import { type AiObservation, MANUAL_PRIOR_WEIGHT, blendTrait } from './domain/blend';
import { type GuidanceEntry, guidanceFor, presetTraits } from './domain/guidance';
import type { ChangeAuthor, Profile, SourceTexts, SubjectKind } from './domain/profile';
import { type ProfileState, deriveState } from './domain/profile-state';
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
  /** Texts the AI has analysed, one each whatever their weight. */
  readonly textsAnalysed: number;
  /** Texts counted for the confidence: a page weighs less than a comment. */
  readonly textsRead: number;
  readonly manuallyAdjusted: boolean;
}

export interface ProfileDetail extends PersonRow {
  readonly traits: TraitScores;
  /** How to write to this person, one entry per predominant colour. Empty while there is no data. */
  readonly guidance: GuidanceEntry[];
  /** Where the analysed texts came from. Empty when the profile was only set by hand. */
  readonly sources: SourceTexts[];
}

export interface ListPeopleFilter {
  readonly query?: string;
  readonly color?: DiscColor;
}

export class ProfileService {
  constructor(
    private readonly profiles: ProfileRepository,
    private readonly directory: PersonDirectoryPort,
    private readonly now: () => Date,
    /** Whose profiles this instance manages: Jira users or JSM customers. */
    private readonly kind: SubjectKind = 'user',
  ) {}

  async listPeople(filter: ListPeopleFilter): Promise<PersonRow[]> {
    const query = filter.query?.trim().toLowerCase();
    const people = (await this.directory.listPeople()).filter(
      (person) => !query || person.displayName.toLowerCase().includes(query),
    );
    const ids = people.map((p) => p.accountId);
    const stored = await this.profiles.findMany(ids);
    const byId = new Map(stored.map((profile) => [profile.subjectId, profile]));
    const sources = await this.profiles.listSourceTexts(stored.map((profile) => profile.subjectId));

    return people
      .map((person) => this.toRow(person, byId.get(person.accountId), sources.get(person.accountId) ?? []))
      .filter((row) => !filter.color || row.predominant.includes(filter.color))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  async getProfile(accountId: string): Promise<ProfileDetail> {
    const person = await this.requirePerson(accountId);
    const profile = await this.profiles.find(accountId);
    return this.toDetail(person, profile);
  }

  /** Manual adjustment of one trait. Always kept; it never lowers the state. */
  async setTrait(accountId: string, trait: TraitKey, value: number, actor: ChangeAuthor): Promise<ProfileDetail> {
    if (!isTraitKey(trait)) throw new ValidationError(`Unknown trait: ${String(trait)}`);
    if (!isValidTraitValue(value)) throw new ValidationError('A trait value must be an integer from 0 to 10');
    const person = await this.requirePerson(accountId);

    const current = (await this.profiles.find(accountId)) ?? this.newProfile(accountId);
    const from = current.traits[trait];

    if (from !== value) {
      const at = this.now();
      await this.profiles.save({
        ...current,
        traits: { ...current.traits, [trait]: value },
        manuallyAdjusted: true,
        updatedAt: at,
      });
      await this.profiles.appendChange({ subjectId: accountId, trait, from, to: value, author: actor, at });
    }

    const saved = await this.profiles.find(accountId);
    return this.toDetail(person, saved);
  }

  /** Fills every trait from the example profile of `color`; each trait that changes is recorded in the history. */
  async applyPreset(accountId: string, color: DiscColor, actor: ChangeAuthor): Promise<ProfileDetail> {
    if (!(COLORS as readonly string[]).includes(color)) throw new ValidationError(`Unknown colour: ${String(color)}`);
    const person = await this.requirePerson(accountId);

    const current = (await this.profiles.find(accountId)) ?? this.newProfile(accountId);
    const target = presetTraits(color);
    const changed = ALL_TRAITS.filter((trait) => current.traits[trait] !== target[trait]);

    if (changed.length > 0) {
      const at = this.now();
      await this.profiles.save({ ...current, traits: target, manuallyAdjusted: true, updatedAt: at });
      for (const trait of changed) {
        await this.profiles.appendChange({
          subjectId: accountId,
          trait,
          from: current.traits[trait],
          to: target[trait],
          author: actor,
          at,
        });
      }
    }

    const saved = await this.profiles.find(accountId);
    return this.toDetail(person, saved);
  }

  /** Where each person stands in the NO_DATA → LEARNING → STABLE life cycle. People without a profile are NO_DATA. */
  async analysisStates(accountIds: readonly string[]): Promise<Map<string, { state: ProfileState; textsRead: number }>> {
    const stored = new Map((await this.profiles.findMany(accountIds)).map((profile) => [profile.subjectId, profile]));
    return new Map(
      accountIds.map((id) => {
        const profile = stored.get(id);
        return [id, { state: profile ? deriveState(profile) : 'NO_DATA', textsRead: profile?.textsRead ?? 0 }] as const;
      }),
    );
  }

  /**
   * Folds what the AI read in `evidence.texts` texts of one source, worth `textCount` once weighted, into a profile. The texts themselves are never seen here.
   * A STABLE profile is left alone. Manual adjustments are kept and weighed, never overwritten.
   */
  async applyAiObservation(
    accountId: string,
    observation: AiObservation,
    textCount: number,
    evidence: { readonly sourceId: string; readonly texts: number },
  ): Promise<{ applied: boolean; state: ProfileState }> {
    const current = (await this.profiles.find(accountId)) ?? this.newProfile(accountId);
    const before = deriveState(current);
    if (before === 'STABLE' || textCount <= 0) return { applied: false, state: before };

    for (const trait of ALL_TRAITS) {
      if (!isValidTraitValue(observation.traits[trait])) {
        throw new ValidationError(`Observed value for ${trait} must be an integer from 0 to 10`);
      }
    }

    const priorWeight = current.textsRead + (current.manuallyAdjusted ? MANUAL_PRIOR_WEIGHT : 0);
    const traits = { ...current.traits };
    const at = this.now();
    for (const trait of ALL_TRAITS) {
      const next = blendTrait(current.traits[trait], priorWeight, observation.traits[trait], textCount);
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

    const updated: Profile = { ...current, traits, textsRead: current.textsRead + textCount, updatedAt: at };
    await this.profiles.save(updated);
    await this.profiles.addSourceTexts(accountId, evidence.sourceId, evidence.texts, textCount);
    return { applied: true, state: deriveState(updated) };
  }

  private async requirePerson(accountId: string): Promise<Person> {
    const person = await this.directory.getPerson(accountId);
    if (!person) throw new NotFoundError(`Person not found: ${accountId}`);
    return person;
  }

  private newProfile(accountId: string): Profile {
    return {
      subjectId: accountId,
      kind: this.kind,
      traits: emptyTraits(),
      manuallyAdjusted: false,
      textsRead: 0,
      updatedAt: this.now(),
    };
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
      textsAnalysed: sources.reduce((sum, source) => sum + source.texts, 0),
      textsRead: profile?.textsRead ?? 0,
      manuallyAdjusted: profile?.manuallyAdjusted ?? false,
    };
  }

  private async toDetail(person: Person, profile: Profile | undefined): Promise<ProfileDetail> {
    const sources = (await this.profiles.listSourceTexts([person.accountId])).get(person.accountId) ?? [];
    const row = this.toRow(person, profile, sources);
    return { ...row, traits: profile?.traits ?? emptyTraits(), guidance: guidanceFor(row.predominant), sources };
  }
}
