import type { ActorAnnotation } from './types';

export type Segment =
  | { kind: 'text'; text: string }
  | { kind: 'actor'; text: string; canonical: string }
  | { kind: 'hedge'; text: string }
  | { kind: 'stance'; text: string }
  | { kind: 'context'; text: string };

// All apostrophe-like characters — normalize so "O'Brien" matches "O'Brien" etc.
const APOSTROPHE_RE = /['‘’‚ʼʻ`]/g;
const APOSTROPHE_CLASS = "['‘’‚ʼʻ`]";

// Add \b only where the phrase boundary character is a word character,
// so phrases starting/ending with punctuation don't get a spurious boundary.
function toExactRegex(phrase: string, flags = 'gi'): RegExp {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Replace any escaped apostrophe with a class matching all apostrophe variants,
  // so annotator output and model summary text always match regardless of quote style.
  const normalized = escaped.replace(APOSTROPHE_RE, APOSTROPHE_CLASS);
  const prefix = /\w/.test(phrase[0]) ? '\\b' : '';
  const suffix = /\w/.test(phrase[phrase.length - 1]) ? '\\b' : '';
  return new RegExp(prefix + normalized + suffix, flags);
}

export function buildSegments(
  text: string,
  actors: ActorAnnotation[],
  hedgePhrases: string[],
  stancePhrases: string[] = [],
  contextPhrases: string[] = []
): Segment[] {
  interface RawMatch {
    start: number;
    end: number;
    kind: 'actor' | 'hedge' | 'stance' | 'context';
    canonical?: string;
  }

  const matches: RawMatch[] = [];

  // Actors: search for every mention string and tag with the actor's canonical name.
  // Sort longer mention strings first so "President Alan Garber" beats "Garber".
  const allMentions: { mention: string; canonical: string }[] = actors.flatMap((a) =>
    // Always include the canonical name itself as a fallback, in case the annotator
    // captured pronouns/back-references but missed the explicit name in the text.
    [...new Set([a.canonical, ...a.mentions])].map((m) => ({ mention: m, canonical: a.canonical }))
  );
  allMentions.sort((a, b) => b.mention.length - a.mention.length);

  for (const { mention, canonical } of allMentions) {
    if (!mention.trim()) continue;
    try {
      const regex = toExactRegex(mention);
      let m;
      while ((m = regex.exec(text)) !== null) {
        matches.push({ start: m.index, end: m.index + m[0].length, kind: 'actor', canonical });
      }
    } catch { /* skip invalid patterns */ }
  }

  // Phrases: exact strings from annotator, sorted longest-first for non-overlap preference.
  const phraseGroups: { phrases: string[]; kind: 'hedge' | 'stance' | 'context' }[] = [
    { phrases: hedgePhrases, kind: 'hedge' },
    { phrases: stancePhrases, kind: 'stance' },
    { phrases: contextPhrases, kind: 'context' },
  ];

  for (const { phrases, kind } of phraseGroups) {
    const sorted = [...phrases].sort((a, b) => b.length - a.length);
    for (const phrase of sorted) {
      if (!phrase.trim()) continue;
      try {
        const regex = toExactRegex(phrase);
        let m;
        while ((m = regex.exec(text)) !== null) {
          matches.push({ start: m.index, end: m.index + m[0].length, kind });
        }
      } catch { /* skip */ }
    }
  }

  // Sort by start position; on ties prefer longer match; actors beat phrases
  matches.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    const lenDiff = (b.end - b.start) - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    // actors win ties over phrases
    return a.kind === 'actor' ? -1 : 1;
  });

  // Greedy non-overlapping selection
  const selected: RawMatch[] = [];
  let lastEnd = 0;
  for (const m of matches) {
    if (m.start >= lastEnd) { selected.push(m); lastEnd = m.end; }
  }

  const segments: Segment[] = [];
  let pos = 0;
  for (const m of selected) {
    if (pos < m.start) segments.push({ kind: 'text', text: text.slice(pos, m.start) });
    const t = text.slice(m.start, m.end);
    if (m.kind === 'actor') segments.push({ kind: 'actor', text: t, canonical: m.canonical! });
    else if (m.kind === 'hedge') segments.push({ kind: 'hedge', text: t });
    else if (m.kind === 'stance') segments.push({ kind: 'stance', text: t });
    else segments.push({ kind: 'context', text: t });
    pos = m.end;
  }
  if (pos < text.length) segments.push({ kind: 'text', text: text.slice(pos) });

  return segments;
}
