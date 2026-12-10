// Cuts the request into pieces, noting which quotes and vague words cover each piece.
import type { Item, VagueHit } from "./schema";

export interface Segment {
  text: string;
  start: number;
  /** Items whose quote covers this piece, shortest (most specific) first. */
  items: Item[];
  vague?: VagueHit;
  masked: boolean;
}

export function segments(text: string, items: Item[], vague: VagueHit[]): Segment[] {
  const quoted = items
    .filter((item) => item.quote)
    .sort((a, b) => a.quote!.end - a.quote!.start - (b.quote!.end - b.quote!.start));
  const tags = Array.from(text.matchAll(/\[(?:email|phone|link)\]/g), (m) => ({
    start: m.index,
    end: m.index + m[0].length,
  }));

  const ranges = [...quoted.map((item) => item.quote!), ...vague, ...tags];
  const cuts = [...new Set([0, text.length, ...ranges.flatMap((r) => [r.start, r.end])])]
    .filter((at) => at >= 0 && at <= text.length)
    .sort((a, b) => a - b);

  return cuts.slice(0, -1).map((start, i) => {
    const end = cuts[i + 1];
    const covers = (r: { start: number; end: number }) => r.start <= start && r.end >= end;
    return {
      text: text.slice(start, end),
      start,
      items: quoted.filter((item) => covers(item.quote!)),
      vague: vague.find(covers),
      masked: tags.some(covers),
    };
  });
}
