import test from 'node:test';
import assert from 'node:assert/strict';
import { splitCues, follow, advance, start } from '../src/cues.ts';

test('empty scripts stay empty, hard line breaks and sentence ends start cues', () => {
  assert.deepEqual(splitCues('  \n\t '), []);
  assert.deepEqual(splitCues('  Hi!  Two words\r\nLast one.  '), [['Hi!'], ['Two', 'words'], ['Last', 'one.']]);
});

test('long pastes retain every word in order and fit short cues', () => {
  for (let length = 1; length <= 100; length++) {
    const words = Array.from({length}, (_, i) => 'Text'.repeat(1 + i % 4));
    const cues = splitCues(words.join(' '));
    assert.deepEqual(cues.flat(), words);
    assert.ok(cues.every(cue => cue.join(' ').length <= 44));
  }
});

test('voice follows phrases across cues, ignores noise and handles repeated words', () => {
  const cues = splitCues('We go and go. Grüße aus Wien! 여기 있어요.');
  let at = follow(cues, start, 'we go');
  assert.deepEqual(at, {cue: 0, word: 1});
  assert.deepEqual(follow(cues, at, 'unrelated remark'), at);
  at = follow(cues, at, 'we go and go');
  assert.deepEqual(at, {cue: 1, word: -1});
  assert.deepEqual(follow(cues, at, 'GRÜẞE aus'), {cue: 1, word: 1});
  assert.deepEqual(follow(cues, at, 'hier 여기 있어요'), {cue: 2, word: 1});
});

test('timed cues stop at the end and can be manually repositioned', () => {
  const cues = splitCues('A B. C.');
  assert.deepEqual(advance(cues, start), {cue: 0, word: 0});
  assert.deepEqual(advance(cues, {cue: 0, word: 1}), {cue: 1, word: 0});
  assert.equal(advance(cues, {cue: 1, word: 0}), null);
  assert.equal(advance([], start), null);
});
