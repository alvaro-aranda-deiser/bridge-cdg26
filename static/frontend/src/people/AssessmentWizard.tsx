import type { AssessmentAnswerDto, AssessmentQuestionDto, TraitScoresDto } from '@contracts/profile/profile';
import Button from '@atlaskit/button/new';
import SectionMessage from '@atlaskit/section-message';
import Spinner from '@atlaskit/spinner';
import { useEffect, useState } from 'react';
import type { ProfileApi } from '../api/profile-api';

type Choice = { most?: string; least?: string };
type Load = { status: 'loading' } | { status: 'ready'; questions: AssessmentQuestionDto[] } | { status: 'error'; message: string };

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown error';
}

/**
 * The self-assessment: for each question, pick the statement that describes the person most and the one that
 * describes them least. The answers go to the backend to be scored and are never stored; the result is handed back
 * as traits for the editor to review and adjust.
 */
export function AssessmentWizard({
  api,
  accountId,
  subjectName,
  isSelf,
  onDone,
  onCancel,
}: {
  api: ProfileApi;
  accountId: string;
  subjectName: string;
  /** Whether the person answering is the person described: only changes the wording. */
  isSelf: boolean;
  onDone: (traits: TraitScoresDto) => void;
  onCancel: () => void;
}) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [index, setIndex] = useState(0);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [scoring, setScoring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getAssessment()
      .then((questions) => !cancelled && setLoad({ status: 'ready', questions }))
      .catch((failure: unknown) => !cancelled && setLoad({ status: 'error', message: messageOf(failure) }));
    return () => {
      cancelled = true;
    };
  }, [api]);

  if (load.status === 'loading') {
    return (
      <div className="dialog-loading">
        <Spinner size="large" label="Loading the test" />
      </div>
    );
  }
  if (load.status === 'error') {
    return (
      <SectionMessage appearance="error" title="Could not load the test">
        <p>{load.message}</p>
      </SectionMessage>
    );
  }

  const { questions } = load;
  const question = questions[index]!;
  const choice = choices[question.id] ?? {};
  const answered = choice.most !== undefined && choice.least !== undefined;
  const last = index === questions.length - 1;
  const who = isSelf ? 'you' : subjectName;

  const pick = (kind: 'most' | 'least', statementId: string) => {
    setChoices((current) => {
      const now = current[question.id] ?? {};
      const other = kind === 'most' ? 'least' : 'most';
      // One statement cannot be both: choosing it for one side clears it from the other.
      const next: Choice = { ...now, [kind]: now[kind] === statementId ? undefined : statementId };
      if (next[other] === statementId) next[other] = undefined;
      return { ...current, [question.id]: next };
    });
  };

  const finish = () => {
    const answers: AssessmentAnswerDto[] = questions.map((q) => ({
      questionId: q.id,
      most: choices[q.id]!.most!,
      least: choices[q.id]!.least!,
    }));
    setScoring(true);
    setError(null);
    api
      .scoreAssessment(accountId, answers)
      .then((result) => onDone(result.traits))
      .catch((failure: unknown) => {
        setError(messageOf(failure));
        setScoring(false);
      });
  };

  return (
    <div className="assessment">
      <p className="page-intro">
        Choose the statement that describes {who} <strong>most</strong> and the one that describes {who}{' '}
        <strong>least</strong>. There are no right answers: Bridge looks at how someone behaves, not how good they are.
        Your answers are not stored, only the profile they lead to.
      </p>
      <div className="assessment-progress" role="status" aria-live="polite">
        <strong>
          Question {index + 1} of {questions.length}
        </strong>
        <div className="assessment-bar" aria-hidden="true">
          <div className="assessment-bar-fill" style={{ width: `${((index + (answered ? 1 : 0)) / questions.length) * 100}%` }} />
        </div>
      </div>
      <h3 className="assessment-topic">{question.topic}</h3>
      {error && (
        <div className="banner">
          <SectionMessage appearance="error" title="Could not score the test">
            <p>{error}</p>
          </SectionMessage>
        </div>
      )}
      <ul className="assessment-list">
        {question.statements.map((statement) => (
          <li
            key={statement.id}
            className={`assessment-row${choice.most === statement.id ? ' is-most' : choice.least === statement.id ? ' is-least' : ''}`}
          >
            <span className="assessment-text">{statement.text}</span>
            <span className="assessment-buttons" role="group" aria-label={statement.text}>
              <Button
                appearance={choice.most === statement.id ? 'primary' : 'default'}
                spacing="compact"
                isSelected={choice.most === statement.id}
                onClick={() => pick('most', statement.id)}
              >
                Most
              </Button>
              <Button
                appearance={choice.least === statement.id ? 'warning' : 'default'}
                spacing="compact"
                isSelected={choice.least === statement.id}
                onClick={() => pick('least', statement.id)}
              >
                Least
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <div className="assessment-nav">
        <Button appearance="subtle" onClick={index === 0 ? onCancel : () => setIndex(index - 1)}>
          {index === 0 ? 'Cancel' : 'Back'}
        </Button>
        {last ? (
          <Button appearance="primary" isDisabled={!answered} isLoading={scoring} onClick={finish}>
            See the result
          </Button>
        ) : (
          <Button appearance="primary" isDisabled={!answered} onClick={() => setIndex(index + 1)}>
            Next
          </Button>
        )}
      </div>
    </div>
  );
}
