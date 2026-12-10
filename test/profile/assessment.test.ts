import { describe, expect, it } from 'vitest';
import {
  ASSESSMENT_QUESTIONS,
  scoreAssessment,
  type AssessmentAnswer,
} from '../../src/profile/services/domain/assessment';
import {
  ALL_TRAITS,
  MAX_TRAIT_POINTS,
  MIN_TRAIT_POINTS,
  TOTAL_POINTS,
  TRAITS_BY_COLOR,
  colorScores,
  predominantColors,
  totalPoints,
  type DiscColor,
} from '../../src/profile/services/domain/disc';
import { ValidationError } from '../../src/shared/domain/errors';

const traitOf = new Map(ASSESSMENT_QUESTIONS.flatMap((q) => q.statements.map((s) => [s.id, s.trait] as const)));
const colorOfTrait = (trait: string): DiscColor =>
  (['D', 'I', 'S', 'C'] as const).find((color) => (TRAITS_BY_COLOR[color] as readonly string[]).includes(trait))!;

/** Answers as someone of one colour would: the statement of that colour is the most, another colour's the least. */
function answersAs(color: DiscColor, least: DiscColor): AssessmentAnswer[] {
  return ASSESSMENT_QUESTIONS.map((question) => {
    const pick = (wanted: DiscColor) => question.statements.find((s) => colorOfTrait(s.trait) === wanted)!.id;
    return { questionId: question.id, most: pick(color), least: pick(least) };
  });
}

describe('assessment questions', () => {
  it('has twelve questions of four statements, one per colour', () => {
    expect(ASSESSMENT_QUESTIONS).toHaveLength(12);
    for (const question of ASSESSMENT_QUESTIONS) {
      expect(question.statements).toHaveLength(4);
      expect(new Set(question.statements.map((s) => colorOfTrait(s.trait))).size).toBe(4);
    }
  });

  it('asks about every trait the same number of times, with different statements', () => {
    for (const trait of ALL_TRAITS) {
      const statements = ASSESSMENT_QUESTIONS.flatMap((q) => q.statements).filter((s) => s.trait === trait);
      expect(statements).toHaveLength(4);
      expect(new Set(statements.map((s) => s.text)).size).toBe(4);
    }
  });

  it('gives every question its own topic', () => {
    const topics = ASSESSMENT_QUESTIONS.map((q) => q.topic);
    expect(topics.every((topic) => topic.trim().length > 0)).toBe(true);
    expect(new Set(topics).size).toBe(12);
  });

  it('has unique ids', () => {
    const ids = ASSESSMENT_QUESTIONS.flatMap((q) => [q.id, ...q.statements.map((s) => s.id)]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('scoreAssessment', () => {
  it('always returns valid points: twelve traits in range adding up to the total', () => {
    for (const color of ['D', 'I', 'S', 'C'] as const) {
      const traits = scoreAssessment(answersAs(color, color === 'D' ? 'C' : 'D'));
      expect(totalPoints(traits)).toBe(TOTAL_POINTS);
      for (const trait of ALL_TRAITS) {
        expect(traits[trait]).toBeGreaterThanOrEqual(MIN_TRAIT_POINTS);
        expect(traits[trait]).toBeLessThanOrEqual(MAX_TRAIT_POINTS);
      }
    }
  });

  it('makes the colour that was chosen most the predominant one', () => {
    for (const color of ['D', 'I', 'S', 'C'] as const) {
      const traits = scoreAssessment(answersAs(color, color === 'D' ? 'C' : 'D'));
      expect(predominantColors(colorScores(traits))).toEqual([color]);
    }
  });

  it('lowers the colour that was chosen least', () => {
    const scores = colorScores(scoreAssessment(answersAs('I', 'C')));
    expect(scores.C).toBeLessThan(scores.D);
    expect(scores.C).toBeLessThan(scores.S);
  });

  it('gives a balanced profile when answering by position, since position carries no meaning', () => {
    const byPosition = ASSESSMENT_QUESTIONS.map((q) => ({
      questionId: q.id,
      most: q.statements[0]!.id,
      least: q.statements[1]!.id,
    }));
    const traits = scoreAssessment(byPosition);
    expect(totalPoints(traits)).toBe(TOTAL_POINTS);
    expect(predominantColors(colorScores(traits))).toEqual([]);
  });

  it('rejects an incomplete test', () => {
    expect(() => scoreAssessment(answersAs('D', 'C').slice(1))).toThrow(ValidationError);
  });

  it('rejects the same statement as most and least', () => {
    const answers = answersAs('D', 'C');
    answers[0] = { ...answers[0]!, least: answers[0]!.most };
    expect(() => scoreAssessment(answers)).toThrow(ValidationError);
  });

  it('rejects a statement from another question and an unknown question', () => {
    const answers = answersAs('D', 'C');
    const foreign = ASSESSMENT_QUESTIONS[1]!.statements[0]!.id;
    expect(() => scoreAssessment([{ ...answers[0]!, most: foreign }, ...answers.slice(1)])).toThrow(ValidationError);
    expect(() => scoreAssessment([{ ...answers[0]!, questionId: 'nope' }, ...answers.slice(1)])).toThrow(ValidationError);
  });

  it('rejects answering a question twice', () => {
    const answers = answersAs('D', 'C');
    expect(() => scoreAssessment([...answers.slice(0, 11), answers[0]!])).toThrow(ValidationError);
  });

  it('knows the trait of every statement', () => {
    expect(traitOf.size).toBe(48);
  });
});
