/**
 * Rule-based utterance matcher (phrase_set_v1).
 *
 * - No fuzzy matching, no keyword `includes` passes: a whole normalized sentence must be
 *   in the accepted set (supported_match) or in the known mismatch set (supported_mismatch).
 * - Everything else is `inconclusive`: we do not claim it is a grammar error.
 * - Negations are never removed; only listed contractions are expanded.
 */

export type MatchOutcome = 'supported_match' | 'supported_mismatch' | 'inconclusive';

export interface TurnMatcherInput {
  intent: string;
  slots: Record<string, string | number | boolean>;
  accepted: string[];
  knownMismatches: string[];
}

export interface RepairInput {
  id: 'repeat' | 'slower';
  accepted: string[];
}

export type MatchResult =
  | { kind: 'goal'; outcome: 'supported_match'; normalized: string; matchedIntent: string; matchedSlots: Record<string, string | number | boolean> }
  | { kind: 'mismatch'; outcome: 'supported_mismatch'; normalized: string }
  | { kind: 'repair'; outcome: 'inconclusive'; repairId: 'repeat' | 'slower'; normalized: string }
  | { kind: 'none'; outcome: 'inconclusive'; normalized: string };

const APOSTROPHES = /[\u2018\u2019\u201B\u02BC\u02B9\u0060\u00B4\u2032]/g;

export function normalizeUtterance(text: string, contractions: Record<string, string>): string {
  // 1. Unicode NFKC
  let s = text.normalize('NFKC');
  // 2. lowercase
  s = s.toLowerCase();
  // 3. curly / typographic apostrophes -> straight
  s = s.replace(APOSTROPHES, "'");
  // 4. expand listed contractions (whole-token only)
  s = s
    .split(/(\s+)/)
    .map((tok) => {
      // keep surrounding punctuation while checking the core token
      const m = /^([^a-z0-9']*)([a-z0-9']+)([^a-z0-9']*)$/.exec(tok);
      if (!m) return tok;
      const core = m[2] ?? '';
      const exp = contractions[core];
      return exp !== undefined ? `${m[1] ?? ''}${exp}${m[3] ?? ''}` : tok;
    })
    .join('');
  // 5. remove punctuation (anything that is not a letter, number or whitespace)
  s = s.replace(/[^\p{L}\p{N}\s]/gu, ' ');
  // 6. collapse whitespace
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

export function buildSet(sentences: string[], contractions: Record<string, string>): Set<string> {
  return new Set(sentences.map((x) => normalizeUtterance(x, contractions)).filter((x) => x.length > 0));
}

export function matchTurn(
  input: string,
  turn: TurnMatcherInput,
  repairs: RepairInput[],
  contractions: Record<string, string>,
): MatchResult {
  const normalized = normalizeUtterance(input, contractions);
  if (normalized.length === 0) return { kind: 'none', outcome: 'inconclusive', normalized };

  // match order: current_turn_accepted -> current_turn_known_mismatches -> global repair -> inconclusive
  if (buildSet(turn.accepted, contractions).has(normalized)) {
    return {
      kind: 'goal',
      outcome: 'supported_match',
      normalized,
      matchedIntent: turn.intent,
      matchedSlots: { ...turn.slots },
    };
  }
  if (buildSet(turn.knownMismatches, contractions).has(normalized)) {
    return { kind: 'mismatch', outcome: 'supported_mismatch', normalized };
  }
  for (const r of repairs) {
    if (buildSet(r.accepted, contractions).has(normalized)) {
      return { kind: 'repair', outcome: 'inconclusive', repairId: r.id, normalized };
    }
  }
  return { kind: 'none', outcome: 'inconclusive', normalized };
}
