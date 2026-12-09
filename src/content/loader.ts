import seed from './curriculum_mvp15.seed.json';
import { CurriculumSchema, type Curriculum, type Mission, type Turn, type Variant } from './schema';
import { validateCurriculum } from './validate';

export class ContentLoadError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Content validation failed:\n${issues.slice(0, 20).join('\n')}`);
    this.name = 'ContentLoadError';
  }
}

export function parseCurriculum(raw: unknown): Curriculum {
  const parsed = CurriculumSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ContentLoadError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
  }
  const { errors } = validateCurriculum(parsed.data);
  if (errors.length) throw new ContentLoadError(errors);
  return parsed.data;
}

let cached: Curriculum | null = null;

/** Load and validate the bundled curriculum once. Throws ContentLoadError on invalid content. */
export function getCurriculum(): Curriculum {
  if (!cached) cached = parseCurriculum(seed);
  return cached;
}

export function getMission(id: string): Mission | undefined {
  return getCurriculum().missions.find((m) => m.id === id);
}

export function getVariant(id: string): { mission: Mission; variant: Variant } | undefined {
  for (const mission of getCurriculum().missions) {
    const variant = mission.variants.find((v) => v.id === id);
    if (variant) return { mission, variant };
  }
  return undefined;
}

export function findTurn(variantId: string, turnId: string): Turn | undefined {
  return getVariant(variantId)?.variant.turns.find((t) => t.id === turnId);
}

export function orderedMissions(): Mission[] {
  return [...getCurriculum().missions].sort((a, b) => a.level - b.level);
}

export function skillTitle(id: string): string {
  return getCurriculum().skills.find((s) => s.id === id)?.titleKo ?? id;
}

/** Replace {placeholders} in a frame with values from a variant (used for the expression tool step). */
export function fillFrame(frame: string, values: Record<string, string | number | boolean>): string {
  const alias: Record<string, string> = { drink: 'item', feeling: 'mood' };
  return frame.replace(/\{(\w+)\}/g, (_, key: string) => {
    const v = values[key] ?? values[alias[key] ?? ''];
    if (v === undefined) return `(${key})`;
    if (key === 'quantity' && typeof v === 'number') return v === 1 ? 'One' : v === 2 ? 'Two' : String(v);
    if (key === 'temperature' && typeof v === 'string') return v.charAt(0).toUpperCase() + v.slice(1);
    if (key === 'color' && typeof v === 'string' && frame.startsWith('{color}')) return v.charAt(0).toUpperCase() + v.slice(1);
    return String(v);
  });
}
