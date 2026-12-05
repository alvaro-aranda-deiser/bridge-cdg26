import { chat } from '@forge/llm';
import type { AiObservation } from '../../profile/services/domain/blend';
import { AnalysisRejectedError } from '../services/domain/analysis';
import { buildAnalysisPrompt, parseObservation } from '../services/domain/observation-format';
import type { TraitAnalyzerPort } from '../services/ports/analysis.ports';

/** Low-cost model for analysis (see docs/spikes/llm.md). Haiku 5.5 rejects `temperature` and `top_p`: they are omitted. */
const MODEL = 'claude-haiku-5-5';
const MAX_COMPLETION_TOKENS = 1500;

type ContentPart = { type?: string; text?: string };

/** Adapter: Forge LLM. The texts go to the model and are not kept; only token usage is logged. */
export class ForgeLlmTraitAnalyzer implements TraitAnalyzerPort {
  async analyze(texts: readonly string[]): Promise<AiObservation> {
    let response;
    try {
      response = await chat({
        model: MODEL,
        messages: [{ role: 'user', content: buildAnalysisPrompt(texts) }],
        max_completion_tokens: MAX_COMPLETION_TOKENS,
      });
    } catch (error) {
      // Forge LLM answers "... prompt disallowed: <category>" when its content policy blocks the input.
      if (error instanceof Error && /disallowed/i.test(error.message)) throw new AnalysisRejectedError(error.message);
      throw error;
    }
    const content: unknown = response.choices[0]?.message.content;
    if (response.usage) console.log(`LLM usage: ${response.usage.input_tokens} in, ${response.usage.output_tokens} out`);
    return parseObservation(joinText(content));
  }
}

/** The answer's content is a list of parts (`[{type: 'text', text}]`), not a plain string. */
function joinText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return (content as ContentPart[])
      .map((part) => (typeof part.text === 'string' ? part.text : ''))
      .join('');
  }
  return '';
}
