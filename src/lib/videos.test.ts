import { describe, expect, it } from 'vitest';
import { classifyLink, parseVideoUrl, youtubeThumb } from './videos';

const ID = 'VgBkCitnQhw';
const canon = `https://www.youtube.com/watch?v=${ID}`;

describe('parseVideoUrl', () => {
  it('reads every common YouTube form as one canonical URL', () => {
    for (const u of [
      `https://www.youtube.com/watch?v=${ID}`,
      `https://youtube.com/watch?v=${ID}&feature=share`,
      `https://m.youtube.com/watch?v=${ID}`,
      `https://youtu.be/${ID}`,
      `https://youtu.be/${ID}?si=abc`,
      `https://www.youtube.com/shorts/${ID}`,
      `https://www.youtube.com/embed/${ID}`,
      `https://www.youtube.com/live/${ID}`,
      `  https://www.youtube.com/watch?v=${ID}  `,
    ]) {
      expect(parseVideoUrl(u)).toEqual({ url: canon, provider: 'youtube', videoId: ID, host: 'youtube.com' });
    }
  });

  it('keeps a start time', () => {
    expect(parseVideoUrl(`https://youtu.be/${ID}?t=54`)?.url).toBe(`${canon}&t=54s`);
    expect(parseVideoUrl(`${canon}&t=1m30s`)?.url).toBe(`${canon}&t=90s`);
    expect(parseVideoUrl(`${canon}&start=7`)?.url).toBe(`${canon}&t=7s`);
    expect(parseVideoUrl(`${canon}&t=soon`)?.url).toBe(canon);
    expect(parseVideoUrl(`${canon}&t=0`)?.url).toBe(canon);
  });

  it('gives other https links a plain tile', () => {
    expect(parseVideoUrl('https://vimeo.com/123456')).toEqual({ url: 'https://vimeo.com/123456', provider: 'other', host: 'vimeo.com' });
    expect(parseVideoUrl('https://www.hockeycanada.ca/drill')?.host).toBe('hockeycanada.ca');
  });

  it('rejects anything that is not a full https link', () => {
    for (const u of ['', 'youtube.com/watch?v=' + ID, `http://www.youtube.com/watch?v=${ID}`, 'javascript:alert(1)', 'ftp://x.com/a', 'https://user:pw@example.com/a', 'not a url']) {
      expect(parseVideoUrl(u)).toBeNull();
    }
  });

  it('rejects a YouTube page that is not a video, and a bad id', () => {
    expect(parseVideoUrl('https://www.youtube.com/@somechannel')).toBeNull();
    expect(parseVideoUrl('https://www.youtube.com/watch?v=short')).toBeNull();
    expect(parseVideoUrl('https://youtu.be/')).toBeNull();
  });

  it('builds the thumbnail address from the id only', () => {
    expect(youtubeThumb(ID)).toBe(`https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);
  });
});

describe('classifyLink', () => {
  it('calls YouTube and Vimeo videos, and everything else a page', () => {
    expect(classifyLink(`https://youtu.be/${ID}`)).toEqual({ url: canon, kind: 'video', provider: 'youtube', videoId: ID });
    expect(classifyLink('https://vimeo.com/123456')).toEqual({ url: 'https://vimeo.com/123456', kind: 'video', provider: 'other' });
    expect(classifyLink('https://www.hockeycanada.ca/plan.pdf')?.kind).toBe('page');
  });
  it('rejects what is not a full https link', () => {
    expect(classifyLink('http://example.com')).toBeNull();
    expect(classifyLink('nope')).toBeNull();
  });
});
