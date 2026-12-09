import { GoogleGenAI, Type } from '@google/genai';
import type { AppConfig } from '../config.ts';

export interface VerificationAnswers {
  q1: string;
  q2: string;
  q3: string;
  q4: string;
}

export interface VerificationContext {
  matchId: string;
  itemTitle: string;
  category: string;
  lostSummary: string;
  foundSummary: string;
  privateReferenceTraits: string;
}

export interface VerificationEvaluation {
  verified: boolean;
  score: number;
  feedback: string;
  engineMode: 'gemini' | 'deterministic_baseline';
}

export function buildVerificationPrompts(category: string, itemTitle: string): string[] {
  return [
    `What are the unique characteristics or engravings of your ${itemTitle}?`,
    `Describe any identifying marks, scratches, or wear patterns on the ${category.toLowerCase()} item.`,
    `What accessories, cases, cables, or tags were associated with it?`,
    `Provide additional ownership evidence (serial suffix, receipt code, or paired device name).`,
  ];
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'with',
  'near',
  'from',
  'for',
  'was',
  'were',
  'that',
  'this',
  'have',
  'has',
  'none',
  'unknown',
  'item',
  'some',
  'very',
  'small',
  'two',
  'one',
  'on',
  'in',
  'of',
  'to',
  'my',
]);

function extractTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export function evaluateDeterministicVerification(
  ctx: VerificationContext,
  answers: VerificationAnswers,
  fallbackReason?: string
): VerificationEvaluation {
  const combinedAnswers = `${answers.q1} ${answers.q2} ${answers.q3} ${answers.q4}`;
  const answerTokens = new Set(extractTokens(combinedAnswers));

  // Reference tokens come from private characteristics + summaries
  const refTokens = extractTokens(ctx.privateReferenceTraits);
  const summaryTokens = extractTokens(`${ctx.itemTitle} ${ctx.lostSummary} ${ctx.foundSummary}`);

  const totalLength =
    answers.q1.trim().length +
    answers.q2.trim().length +
    answers.q3.trim().length +
    answers.q4.trim().length;

  let refMatched = 0;
  for (const t of new Set(refTokens)) {
    if (answerTokens.has(t)) refMatched++;
  }
  const refUniqueCount = new Set(refTokens).size;
  const refRatio = refUniqueCount > 0 ? refMatched / refUniqueCount : 0;

  let summaryMatched = 0;
  for (const t of new Set(summaryTokens)) {
    if (answerTokens.has(t)) summaryMatched++;
  }
  const summaryUniqueCount = new Set(summaryTokens).size;
  const summaryRatio = summaryUniqueCount > 0 ? summaryMatched / summaryUniqueCount : 0;

  // Specificity bonus for concrete identifiers (numbers, codes, quotes, multi-word detail)
  const hasSpecificCodeOrNumber = /\d{2,}|"[^"]+"|#\w+/i.test(combinedAnswers);
  const specificityScore = Math.min(25, Math.floor(totalLength / 8)) + (hasSpecificCodeOrNumber ? 12 : 0);

  let rawScore = 0;
  if (refUniqueCount > 0) {
    rawScore = refRatio * 68 + summaryRatio * 14 + specificityScore * 0.65;
  } else {
    rawScore = summaryRatio * 55 + specificityScore;
  }

  // Penalize very short / generic answers
  if (totalLength < 20 || answerTokens.size < 4) {
    rawScore = Math.min(rawScore, 42);
  }

  const score = Number(Math.max(5, Math.min(98.5, rawScore)).toFixed(1));
  const verified = score >= 70;

  const modeNote = fallbackReason
    ? `Deterministic verification baseline (${fallbackReason}).`
    : 'Deterministic verification baseline.';

  const feedback = verified
    ? `${modeNote} Claimant responses corroborated ${refMatched} reference identifier(s) with sufficient specificity (score ${score}%). Handoff authorized.`
    : `${modeNote} Insufficient corroborating details matched against vault reference traits (score ${score}%, minimum 70% required).`;

  return {
    verified,
    score,
    feedback,
    engineMode: 'deterministic_baseline',
  };
}

export async function evaluateOwnershipVerification(
  ctx: VerificationContext,
  answers: VerificationAnswers,
  config: AppConfig
): Promise<VerificationEvaluation> {
  if (!config.geminiApiKey) {
    return evaluateDeterministicVerification(ctx, answers);
  }

  try {
    const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
    const promptText = `Evaluate a claimant's private ownership verification responses for FINDORA AI.

ITEM UNDER VERIFICATION:
- Match ID: ${ctx.matchId}
- Item Title: ${ctx.itemTitle}
- Category: ${ctx.category}
- Lost Dossier: ${ctx.lostSummary}
- Found Custody Log: ${ctx.foundSummary}
- Private Reference Traits (CONFIDENTIAL): ${ctx.privateReferenceTraits || ctx.lostSummary}

CLAIMANT ANSWERS:
1. Unique characteristics: ${answers.q1}
2. Identifying marks or scratches: ${answers.q2}
3. Associated accessories: ${answers.q3}
4. Additional ownership evidence: ${answers.q4}

Score the ownership claim from 0 to 100 based on specificity and consistency with the confidential reference traits. A score >= 70 means verified = true. Do NOT leak the confidential reference traits in your feedback.`;

    const response = await ai.models.generateContent({
      model: config.geminiModel,
      contents: promptText,
      config: {
        systemInstruction:
          'You are FINDORA AI Ownership Verification Judge. Evaluate claims strictly yet fairly without revealing confidential reference traits.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            verified: { type: Type.BOOLEAN },
            score: { type: Type.NUMBER },
            feedback: { type: Type.STRING },
          },
          required: ['verified', 'score', 'feedback'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
    const score = Number(
      Math.max(0, Math.min(100, Number(parsed.score) || 0)).toFixed(1)
    );
    const verified = typeof parsed.verified === 'boolean' ? parsed.verified : score >= 70;
    const feedback =
      typeof parsed.feedback === 'string' && parsed.feedback.trim()
        ? parsed.feedback.trim()
        : verified
        ? 'Claimant details align with vault inspection records. Handoff authorized.'
        : 'Submitted details did not sufficiently corroborate confidential item traits.';

    return {
      verified,
      score,
      feedback,
      engineMode: 'gemini',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gemini request failed';
    return evaluateDeterministicVerification(ctx, answers, msg);
  }
}
