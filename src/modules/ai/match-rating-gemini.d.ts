import type { MatchRatingInput, MatchRatingResult } from './ai.types.ts';
export function evaluateWithGemini(input: MatchRatingInput & { geminiKey: string }): Promise<MatchRatingResult | null>;
