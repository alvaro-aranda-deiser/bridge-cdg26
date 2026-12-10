import { ValidationError } from '../../../shared/domain/errors';
import { ALL_TRAITS, COLORS, TRAITS_BY_COLOR, fitToTotal, type DiscColor, type TraitKey, type TraitScores } from './disc';

/**
 * The self-assessment: twelve questions, each with four statements (one per colour). For each question the person
 * picks the statement that describes them (or, for an observer, the person) MOST and the one that describes them
 * LEAST. This is the classic forced-choice DISC format: it fits the fixed point budget, because choosing one
 * statement over the others is exactly how points are shared out. Pure code.
 *
 * Statements are worded without a subject ("Says things straight") so the same test serves someone describing
 * themself and someone describing a colleague or a customer. Every trait is asked about in four questions, each
 * time with a different statement.
 */

export interface AssessmentStatement {
  readonly id: string;
  readonly text: string;
  readonly trait: TraitKey;
}

export interface AssessmentQuestion {
  readonly id: string;
  /** What the question is about, shown above the statements: "In a team meeting". */
  readonly topic: string;
  readonly statements: readonly AssessmentStatement[];
}

export interface AssessmentAnswer {
  readonly questionId: string;
  readonly most: string;
  readonly least: string;
}

/** Four statements for each trait, one used per question that asks about it. */
const STATEMENTS: Record<TraitKey, readonly [string, string, string, string]> = {
  direct: [
    'Says things straight, even when it is uncomfortable',
    'Gets to the point without small talk',
    'Disagrees openly instead of staying quiet',
    'Gives blunt feedback and expects the same back',
  ],
  decisive: [
    'Makes the call quickly with what is known',
    'Prefers a fast decision to a perfect one',
    'Takes charge when nobody else does',
    'Chooses a direction and moves on',
  ],
  resultsOriented: [
    'Focuses on the goal and the deadline',
    'Measures a good day by what got done',
    'Gets impatient with discussion that leads nowhere',
    'Pushes to finish what was started',
  ],
  enthusiastic: [
    'Brings energy that lifts the mood of a room',
    'Gets excited about new ideas and shows it',
    'Reacts to good news with visible enthusiasm',
    'Stays upbeat when things get hard',
  ],
  sociable: [
    'Starts conversations with people they barely know',
    'Is happiest when working with a lot of people',
    'Remembers the names and stories of colleagues',
    'Is easy to approach and chatty',
  ],
  persuasive: [
    'Convinces others by telling a good story',
    'Wins people over to an idea',
    'Sells ideas with confidence and charm',
    'Gets buy-in from reluctant people',
  ],
  patient: [
    'Stays calm when others are in a hurry',
    'Lets people take the time they need',
    'Listens to the end before answering',
    'Does not push for quick answers',
  ],
  collaborative: [
    'Checks that everyone on the team agrees',
    'Offers help before being asked',
    'Gives credit to the team instead of themself',
    'Looks for solutions that suit everybody',
  ],
  consistent: [
    'Keeps a steady routine and sticks to it',
    'Is reliable: does what was agreed',
    'Prefers stable situations to constant change',
    'Behaves the same way day after day',
  ],
  analytical: [
    'Asks for the data before forming an opinion',
    'Weighs pros and cons before agreeing',
    'Looks for the reason behind a problem',
    'Questions assumptions that nobody checked',
  ],
  precise: [
    'Notices small errors others miss',
    'Double-checks details before sending anything',
    'Wants exact wording, numbers and dates',
    'Is uncomfortable with vague requests',
  ],
  systematic: [
    'Follows a clear process step by step',
    'Keeps things organised and documented',
    'Plans before starting',
    'Likes checklists and templates',
  ],
};

const QUESTION_COUNT = 12;

/** The situation each question is about, in question order. The statements of a question fit its topic. */
const TOPICS: readonly string[] = [
  'In a team meeting',
  'When working with others',
  'Day to day at work',
  'When a new idea comes up',
  'When working on a project',
  'Getting work done',
  'In a discussion',
  'Inside a team',
  'When something changes or starts',
  'When things get hard',
  'When someone asks for something',
  'Over a long project',
];

/**
 * Question `q` asks about trait number `q % 3` of every colour, using statement number `floor(q / 3)` of each, and
 * lists the colours starting from a different one each time so the answer is not tied to a position.
 */
function buildQuestions(): readonly AssessmentQuestion[] {
  return Array.from({ length: QUESTION_COUNT }, (_, q) => {
    const traitIndex = q % 3;
    const statementIndex = Math.floor(q / 3);
    const colors: DiscColor[] = COLORS.map((_color, i) => COLORS[(i + q) % COLORS.length]!);
    return {
      id: `q${q + 1}`,
      topic: TOPICS[q]!,
      statements: colors.map((color, i) => {
        const trait = TRAITS_BY_COLOR[color][traitIndex]!;
        return { id: `q${q + 1}${'abcd'[i]}`, text: STATEMENTS[trait][statementIndex]!, trait };
      }),
    };
  });
}

export const ASSESSMENT_QUESTIONS: readonly AssessmentQuestion[] = buildQuestions();

/** Points per answer before they are fitted to the total: a trait is chosen most/least up to four times. */
const POINTS_PER_CHOICE = 5;

/**
 * Turns a complete set of answers into valid trait points. A statement chosen most counts +1 for its trait and one
 * chosen least counts -1; the twelve results are scaled and fitted to the fixed total, so the result is always a
 * valid profile. The answers are checked first: all twelve questions, once each, with two different statements of
 * that question.
 */
export function scoreAssessment(answers: readonly AssessmentAnswer[]): TraitScores {
  const byQuestion = new Map(ASSESSMENT_QUESTIONS.map((question) => [question.id, question]));
  const answered = new Set<string>();
  const raw = Object.fromEntries(ALL_TRAITS.map((trait) => [trait, 0])) as TraitScores;

  for (const answer of answers) {
    const question = byQuestion.get(answer.questionId);
    if (!question) throw new ValidationError(`Unknown question: ${answer.questionId}`);
    if (answered.has(question.id)) throw new ValidationError(`Question ${question.id} was answered twice`);
    answered.add(question.id);

    const most = question.statements.find((statement) => statement.id === answer.most);
    const least = question.statements.find((statement) => statement.id === answer.least);
    if (!most || !least) throw new ValidationError(`Question ${question.id}: choose statements from that question`);
    if (most.id === least.id) throw new ValidationError(`Question ${question.id}: most and least must differ`);
    raw[most.trait] += 1;
    raw[least.trait] -= 1;
  }
  if (answered.size !== QUESTION_COUNT) {
    throw new ValidationError(`Answer all ${QUESTION_COUNT} questions (${answered.size} answered)`);
  }

  return fitToTotal(Object.fromEntries(ALL_TRAITS.map((trait) => [trait, raw[trait] * POINTS_PER_CHOICE])) as TraitScores);
}
