import { NotFoundError, ValidationError } from '../../shared/domain/errors';
import {
  COLORS,
  type ColorScores,
  type DiscColor,
  ALL_TRAITS,
  type TraitKey,
  type TraitScores,
  colorScores,
  emptyTraits,
  isTraitKey,
  isValidTraitValue,
  predominantColors,
} from './domain/disc';
import { type GuidanceEntry, guidanceFor, presetTraits } from './domain/guidance';
import type { ChangeAuthor, Profile, ProfileChange, SubjectKind } from './domain/profile';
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
  readonly textsRead: number;
}

export interface ProfileDetail extends PersonRow {
  readonly traits: TraitScores;
  /** How to write to this person, one entry per predominant colour. Empty while there is no data. */
  readonly guidance: GuidanceEntry[];
  /** Newest first. */
  readonly history: ProfileChange[];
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
    const stored = await this.profiles.findMany(people.map((p) => p.accountId));
    const byId = new Map(stored.map((profile) => [profile.subjectId, profile]));

    return people
      .map((person) => this.toRow(person, byId.get(person.accountId)))
      .filter((row) => !filter.color || row.predominant.includes(filter.color))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  async getProfile(accountId: string): Promise<ProfileDetail> {
    const person = await this.requirePerson(accountId);
    const profile = await this.profiles.find(accountId);
    return this.toDetail(person, profile, await this.profiles.listChanges(accountId));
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
    return this.toDetail(person, saved, await this.profiles.listChanges(accountId));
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
    return this.toDetail(person, saved, await this.profiles.listChanges(accountId));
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

  private toRow(person: Person, profile: Profile | undefined): PersonRow {
    const state = profile ? deriveState(profile) : 'NO_DATA';
    const scores = profile && state !== 'NO_DATA' ? colorScores(profile.traits) : null;
    return {
      accountId: person.accountId,
      displayName: person.displayName,
      ...(person.avatarUrl ? { avatarUrl: person.avatarUrl } : {}),
      state,
      scores,
      predominant: scores ? predominantColors(scores) : [],
      textsRead: profile?.textsRead ?? 0,
    };
  }

  private toDetail(person: Person, profile: Profile | undefined, history: ProfileChange[]): ProfileDetail {
    const row = this.toRow(person, profile);
    return { ...row, traits: profile?.traits ?? emptyTraits(), guidance: guidanceFor(row.predominant), history };
  }
}
