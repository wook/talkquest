import { describe, expect, it } from 'vitest';
import { getCurriculum } from '../src/content/loader';
import { validateCurriculum } from '../src/content/validate';

describe('curriculum content', () => {
  it('loads and validates the bundled seed without errors', () => {
    const c = getCurriculum();
    expect(c.missions).toHaveLength(15);
    expect(c.zones).toHaveLength(3);
    expect(c.badges).toHaveLength(8);
    expect(c.decorations).toHaveLength(6);
    expect(c.missions.flatMap((m) => m.variants)).toHaveLength(60);
  });
  it('prints pedagogical warnings (informational)', () => {
    const w = validateCurriculum(getCurriculum()).warnings;
    console.log(w.join('\n'));
    expect(Array.isArray(w)).toBe(true);
  });
});
