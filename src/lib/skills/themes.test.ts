import { describe, expect, it } from 'vitest';
import { spine, themeProblems, themes, topicNamesOf, type ThemesFile } from './themes';

const copy = (): ThemesFile => JSON.parse(JSON.stringify(themes));

describe('themes and phases', () => {
  it('loads 14 themes in 6 phases with no problems', () => {
    expect(themes.themes).toHaveLength(14);
    expect(themes.phases).toHaveLength(6);
    expect(themeProblems(themes)).toEqual([]);
  });

  it('every phase has two or three themes, each with real skills', () => {
    for (const p of spine) {
      expect(p.themes.length).toBeGreaterThanOrEqual(2);
      expect(p.themes.length).toBeLessThanOrEqual(3);
      for (const t of p.themes) expect(topicNamesOf(t).length).toBeGreaterThan(0);
    }
  });

  it('the season starts with balance and ends with pivots', () => {
    expect(spine[0]!.themes[0]!.name).toBe('Stand tall');
    expect(spine.at(-1)!.themes.at(-1)!.name).toBe('Pivot around');
  });

  it('ids are opaque and permanent', () => {
    for (const x of [...themes.phases, ...themes.themes]) expect(x.id).toMatch(/^(th|ph)_[a-z0-9]{6}$/);
  });

  it('flags an unknown topic or phase, a duplicate id and a phase with the wrong number of themes', () => {
    const bad = copy();
    bad.themes[0]!.skills = ['sk_zzzzzz'];
    bad.themes[1]!.phase = 'ph_zzzzzz';
    bad.themes[2]!.id = bad.themes[3]!.id;
    const text = themeProblems(bad).join('\n');
    expect(text).toMatch(/unknown skill/);
    expect(text).toMatch(/unknown phase/);
    expect(text).toMatch(/Duplicate id/);
    expect(text).toMatch(/needs 2 or 3/);
  });
});

describe('editing a set (decision 0061)', () => {
  it('an empty set has a problem but a half-written one can still be saved', async () => {
    const { emptyThemes, themesDraftFile } = await import('./themes');
    expect(themeProblems(emptyThemes())).toEqual(['Add at least one phase.']);
    const half = { version: 1, draft: true, phases: [{ id: 'ph_aaaaaa', name: '' }], themes: [{ id: 'th_aaaaaa', phase: 'ph_aaaaaa', skills: [], name: '', teaches: '' }] };
    expect(themesDraftFile.safeParse(half).success).toBe(true);
    const text = themeProblems(half as never).join('\n');
    expect(text).toMatch(/needs at least one skill/);
    expect(text).toMatch(/has no name/);
  });

  it('a skill can be in only one theme', () => {
    const bad = copy();
    bad.themes[1]!.skills = [...bad.themes[1]!.skills, bad.themes[0]!.skills[0]!];
    expect(themeProblems(bad).join('\n')).toMatch(/more than one theme/);
  });

  it('a renamed theme keeps its id, so a team stays where it was', () => {
    const edited = copy();
    const before = edited.themes[0]!.id;
    edited.themes[0]!.name = 'Tall and tough';
    expect(edited.themes[0]!.id).toBe(before);
    expect(themeProblems(edited)).toEqual([]);
  });
});
