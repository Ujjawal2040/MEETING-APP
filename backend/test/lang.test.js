// Regression test: meeting languages chosen in the app (lang.js)
// Bad input from the app must be cleaned, and transcription hints must only force a language
// when the meeting has exactly one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanLanguages, meetingLangs, withNotesLanguage, sttHints, writeIn, notesLangName } from '../src/lang.js';

test('regression: cleanLanguages drops bad input and caps spoken languages', () => {
  assert.equal(cleanLanguages(null), null);
  assert.equal(cleanLanguages({ notes: 'xx' }), null, 'unknown notes language is rejected');

  // unknown codes, duplicates and the notes language itself are removed; max 2 extra
  assert.deepEqual(
    cleanLanguages({ notes: 'en', spoken: ['hi', 'hi', 'en', 'xx', 'de', 'es'] }),
    { notes: 'en', spoken: ['hi', 'de'] },
  );
  assert.deepEqual(cleanLanguages({ notes: 'en', spoken: 'hi' }), { notes: 'en', spoken: [] }, 'non-array spoken');

  // notes-only: notes language is not spoken, up to 3 spoken languages kept
  assert.deepEqual(
    cleanLanguages({ notes: 'de', spoken: ['hi', 'en', 'es', 'hinglish'], notesOnly: true }),
    { notes: 'de', spoken: ['hi', 'en', 'es'], notesOnly: true },
  );
  // notes-only with nothing spoken falls back to a normal setup
  assert.deepEqual(cleanLanguages({ notes: 'de', spoken: [], notesOnly: true }), { notes: 'de', spoken: [] });
});

test('regression: switching notes language keeps the spoken languages', () => {
  const l = { notes: 'en', spoken: ['hi'] };
  assert.deepEqual(meetingLangs(l), ['en', 'hi']);
  assert.deepEqual(meetingLangs(null), []);

  // switch to a language that was spoken -> stays a normal setup
  assert.deepEqual(withNotesLanguage(l, 'hi'), { notes: 'hi', spoken: ['en'] });
  // switch to one that was not spoken -> notes-only, spoken list unchanged
  assert.deepEqual(withNotesLanguage(l, 'de'), { notes: 'de', spoken: ['en', 'hi'], notesOnly: true });
  assert.deepEqual(withNotesLanguage(null, 'es'), { notes: 'es', spoken: [] });

  assert.equal(notesLangName({ notes: 'de' }), 'German');
  assert.match(writeIn({ notes: 'hinglish' }), /Roman \(Latin\) script/);
});

test('regression: STT hints force a language only for single-language meetings', () => {
  assert.deepEqual(sttHints(null), {});

  const en = sttHints({ notes: 'en', spoken: [] });
  assert.equal(en.scribeLanguage, 'eng');
  assert.equal(en.whisperLanguage, 'en');
  assert.match(en.prompt, /^Meeting in English\./);

  const mixed = sttHints({ notes: 'en', spoken: ['de'] });
  assert.equal(mixed.scribeLanguage, undefined, 'two languages must not force one');
  assert.equal(mixed.whisperLanguage, 'auto');
  assert.match(mixed.prompt, /^Meeting in English, German\./);

  // Hinglish is Hindi + English, so it is never forced to a single language
  const hinglish = sttHints({ notes: 'hinglish', spoken: [] });
  assert.equal(hinglish.scribeLanguage, undefined);
  assert.equal(hinglish.whisperLanguage, 'auto');
});