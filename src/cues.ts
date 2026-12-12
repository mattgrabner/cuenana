export const start = { cue: 0, word: -1 };
type Position = typeof start;
type Script = string[][];

// Keep the reader close to the lens even when a paste has no punctuation.
export function splitCues(text: string): Script {
  const cues: Script = [];
  for (const sentence of text.trim().split(/(?:[\r\n]+|(?<=[.!?。！？])\s+)/u)) {
    let line: string[] = [];
    for (const word of sentence.match(/\S+/g) ?? []) {
      if (line.length && [...line, word].join(' ').length > 44) {
        cues.push(line);
        line = [];
      }
      line.push(word);
    }
    if (line.length) cues.push(line);
  }
  return cues;
}

export function advance(cues: Script, { cue, word }: Position): Position | null {
  if (!cues[cue]) return null;
  if (word + 1 < cues[cue].length) return { cue, word: word + 1 };
  return cues[cue + 1] ? { cue: cue + 1, word: 0 } : null;
}

function normalize(word: string) {
  return word.normalize().toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
}

// Match the longest suffix, preferring nearby words on ties. Require a phrase
// before skipping to the next cue so a stray "the" can't jump a whole line.
export function follow(cues: Script, at: Position, transcript: string): Position {
  const heard = transcript.trim().split(/\s+/).slice(-5).map(normalize).filter(Boolean);
  if (!heard.length) return at;
  let best = 0;
  let match = at;
  const words: string[] = [];
  for (let cue = at.cue; cue <= at.cue + 1 && cues[cue]; cue++) {
    for (const [word, token] of cues[cue].entries()) {
      const value = normalize(token);
      if (!value) continue;
      words.push(value);
      if (cue === at.cue && word < at.word) continue;
      let score = 0;
      while (score < heard.length && words.at(-1 - score) === heard.at(-1 - score)) score++;
      if (score <= best || (cue !== at.cue && score < 2)) continue;
      best = score;
      match = word === cues[cue].length - 1 && cues[cue + 1]
        ? { cue: cue + 1, word: -1 } : { cue, word };
    }
  }
  return match;
}
