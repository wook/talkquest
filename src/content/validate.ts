import type { Curriculum } from './schema';
import { buildSet, normalizeUtterance } from '../domain/matcher';

/**
 * Semantic content validation beyond the Zod shape.
 * `errors` make content loading fail. `warnings` are pedagogical review notes
 * (they are listed in docs/CONTENT_REVIEW.md and checked by tests, but do not block the app).
 */
export interface ContentIssues {
  errors: string[];
  warnings: string[];
}

const NUMBER_WORDS: Record<string, string> = { '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five' };

/** taskValues key -> matcher slot key (when they differ) */
const TASK_TO_SLOT: Record<string, string> = { mood: 'feeling' };

/** taskValues keys whose values are learner-produced vocabulary (must be taught first). */
const VOCAB_KEYS = new Set(['item', 'size', 'temperature', 'service', 'color', 'payment', 'country', 'job', 'mood', 'quantity']);

/** slot keys whose value must literally appear (as whole words) in every accepted sentence */
const LITERAL_SLOT_KEYS = new Set(['item', 'size', 'temperature', 'service', 'color', 'payment', 'country', 'job', 'feeling', 'name', 'quantity']);

function hasWords(normalized: string, words: string): boolean {
  return ` ${normalized} `.includes(` ${words} `);
}

export function validateCurriculum(c: Curriculum): ContentIssues {
  const errors: string[] = [];
  const warnings: string[] = [];
  const C = c.engineContract.contractions;
  const skillIds = new Set(c.skills.map((s) => s.id));
  const missionIds = new Set(c.missions.map((m) => m.id));
  const zoneIds = new Set(c.zones.map((z) => z.id));
  const repairSets = c.engineContract.globalRepairActions.map((r) => ({ id: r.id, set: buildSet(r.accepted, C) }));

  // unique ids
  const seenVariant = new Set<string>();
  for (const m of c.missions) {
    if (!zoneIds.has(m.zoneId)) errors.push(`${m.id}: unknown zone ${m.zoneId}`);
    for (const p of m.prerequisites) if (!missionIds.has(p)) errors.push(`${m.id}: unknown prerequisite ${p}`);
    const pools = { learning: 0, checkpoint: 0 };
    for (const v of m.variants) {
      if (seenVariant.has(v.id)) errors.push(`duplicate variant id ${v.id}`);
      seenVariant.add(v.id);
      if (!v.id.startsWith(`${m.id}-`)) errors.push(`${v.id}: variant id does not belong to ${m.id}`);
      pools[v.pool] += 1;
      if (v.pool === 'checkpoint' && v.showAnswerBeforeFirstSubmission) {
        errors.push(`${v.id}: checkpoint variant must not show the answer before the first submission`);
      }
      if (v.pool === 'checkpoint' && !v.hideNpcEnglishSubtitleByDefault) {
        errors.push(`${v.id}: checkpoint variant must hide NPC English subtitles by default`);
      }
      const turnIds = new Set<string>();
      for (const t of v.turns) {
        if (turnIds.has(t.id)) errors.push(`${v.id}: duplicate turn ${t.id}`);
        turnIds.add(t.id);
        if (!skillIds.has(t.skillId)) errors.push(`${v.id}/${t.id}: unknown skill ${t.skillId}`);
        const acc = buildSet(t.matcher.accepted, C);
        const mis = buildSet(t.matcher.knownMismatches, C);
        for (const a of acc) {
          if (mis.has(a)) errors.push(`${v.id}/${t.id}: "${a}" is both accepted and a known mismatch`);
          // a repair phrase that is accepted for a non-repair goal would hide the repair action
          for (const r of repairSets) {
            if (r.set.has(a) && t.skillId !== `request_${r.id}`) {
              errors.push(`${v.id}/${t.id}: accepted "${a}" collides with global repair "${r.id}"`);
            }
          }
        }
        if (!acc.has(normalizeUtterance(t.modelAnswerEn, C))) {
          errors.push(`${v.id}/${t.id}: modelAnswerEn "${t.modelAnswerEn}" is not in the accepted set`);
        }
        // slot literal consistency: every accepted sentence must carry the slot value
        for (const [k, val] of Object.entries(t.matcher.slots)) {
          if (!LITERAL_SLOT_KEYS.has(k) || typeof val === 'boolean') continue;
          const raw = String(val).toLowerCase();
          const alts = [raw, NUMBER_WORDS[raw]].filter(Boolean) as string[];
          for (const a of acc) {
            if (!alts.some((w) => hasWords(a, normalizeUtterance(w, C)))) {
              warnings.push(`${v.id}/${t.id}: accepted "${a}" does not contain slot ${k}=${raw}`);
            }
          }
          // a known mismatch must not be the same request for the same value without negation
        }
      }
      for (const g of v.allRequiredGoalIds) if (!turnIds.has(g)) errors.push(`${v.id}: required goal ${g} has no turn`);
      // task values <-> slots consistency (speaker/condition/answer slot agreement)
      for (const [k, val] of Object.entries(v.taskValues)) {
        const slotKey = TASK_TO_SLOT[k] ?? k;
        const turnsWithSlot = v.turns.filter((t) => slotKey in t.matcher.slots);
        for (const t of turnsWithSlot) {
          if (String(t.matcher.slots[slotKey]).toLowerCase() !== String(val).toLowerCase()) {
            errors.push(`${v.id}/${t.id}: slot ${slotKey}=${String(t.matcher.slots[slotKey])} disagrees with taskValues.${k}=${String(val)}`);
          }
        }
      }
      if (typeof v.taskValues.npcName === 'string' && v.taskValues.npcName !== v.npcId) {
        errors.push(`${v.id}: taskValues.npcName ${v.taskValues.npcName} != npcId ${v.npcId}`);
      }
      if (typeof v.taskValues.npc === 'string' && v.taskValues.npc !== v.npcId) {
        errors.push(`${v.id}: taskValues.npc ${v.taskValues.npc} != npcId ${v.npcId}`);
      }
    }
    // assessment must not just replay a learning variant: condition combination has to differ
    const key = (v: (typeof m.variants)[number]) => JSON.stringify(Object.entries(v.taskValues).sort());
    const learnKeys = new Set(m.variants.filter((v) => v.pool === 'learning').map(key));
    for (const v of m.variants.filter((x) => x.pool === 'checkpoint')) {
      if (learnKeys.has(key(v))) errors.push(`${v.id}: checkpoint repeats a learning variant's exact conditions`);
    }
    if (pools.learning < 1 || pools.checkpoint < 1) errors.push(`${m.id}: needs at least one learning and one checkpoint variant`);
  }

  // zones & gates
  for (const z of c.zones) {
    const gate = c.missions.find((m) => m.id === z.gateMissionId);
    if (!gate) errors.push(`zone ${z.id}: gate ${z.gateMissionId} missing`);
    else if (gate.kind !== 'gate') errors.push(`zone ${z.id}: ${gate.id} is not a gate mission`);
    for (const lv of z.levels) {
      const m = c.missions.find((x) => x.level === lv);
      if (!m) errors.push(`zone ${z.id}: level ${lv} has no mission`);
      else if (m.zoneId !== z.id) errors.push(`zone ${z.id}: level ${lv} mission ${m.id} is in zone ${m.zoneId}`);
    }
  }

  // pedagogy: gate skills must be practised earlier; checkpoint vocabulary must be taught first
  const sorted = [...c.missions].sort((a, b) => a.level - b.level);
  const skillsSeen = new Set<string>();
  const vocabSeen = new Set<string>();
  const sentencesSeen = new Set<string>();
  const framePatterns: RegExp[] = [];
  const coveredByEarlier = (sentence: string) => {
    const n = normalizeUtterance(sentence, C);
    return sentencesSeen.has(n) || framePatterns.some((re) => re.test(n));
  };
  for (const m of sorted) {
    for (const w of m.vocabulary) vocabSeen.add(normalizeUtterance(w.en, C));
    const learningSentences = new Set<string>();
    for (const v of m.variants.filter((x) => x.pool === 'learning')) {
      for (const t of v.turns) for (const a of t.matcher.accepted) learningSentences.add(normalizeUtterance(a, C));
    }
    for (const v of m.variants) {
      for (const t of v.turns) {
        if (m.kind === 'gate' && !skillsSeen.has(t.skillId) && !coveredByEarlier(t.modelAnswerEn)) {
          errors.push(`${v.id}/${t.id}: gate uses skill ${t.skillId} whose sentence no earlier mission taught`);
        }
      }
      if (v.pool === 'checkpoint') {
        for (const [k, val] of Object.entries(v.taskValues)) {
          if (!VOCAB_KEYS.has(k)) continue;
          const raw = String(val).toLowerCase();
          const word = normalizeUtterance(NUMBER_WORDS[raw] ?? raw, C);
          if (!vocabSeen.has(word)) warnings.push(`${v.id}: condition ${k}=${raw} is not in this or an earlier mission's vocabulary list`);
        }
      }
      if (m.kind === 'gate') {
        for (const t of v.turns) {
          if (!coveredByEarlier(t.modelAnswerEn)) {
            warnings.push(`${v.id}/${t.id}: gate model sentence "${t.modelAnswerEn}" is not covered by an earlier sentence or frame`);
          }
        }
      }
    }
    for (const v of m.variants) for (const t of v.turns) skillsSeen.add(t.skillId);
    for (const s of learningSentences) sentencesSeen.add(s);
    for (const f of m.newFrames) {
      const marked = normalizeUtterance(f.replace(/\{\w+\}/g, ' zzslotzz '), C);
      framePatterns.push(new RegExp(`^${marked.replace(/zzslotzz/g, '[a-z0-9 ]+')}$`));
    }
    for (const v of m.variants) for (const t of v.turns) for (const a of t.matcher.accepted) sentencesSeen.add(normalizeUtterance(a, C));
  }

  for (const b of ['first_quest', 'first_voice', 'repair', 'weekly_rhythm', 'welcome_back', 'cafe_gate', 'shop_gate', 'delayed_recall']) {
    if (!c.badges.some((x) => x.id === b)) errors.push(`badge ${b} missing`);
  }
  return { errors, warnings };
}
