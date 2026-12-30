# The daily voice check

Every morning, after the edition is published, someone reads how the free voice will say the day's new words and corrects the wrong ones.

1. Get the sound tool ready: `python3 -m venv /tmp/kv && /tmp/kv/bin/pip install -q kokoro-onnx==0.7.0` and `(cd tools/audio && npm ci --silent)`
2. `KOKORO_PYTHON=/tmp/kv/bin/python node tools/audio/names-check.mjs DATE` lists each word the voice has never said, with its sounds (IPA), and the numbers.
3. Go through **every** line. Is that how people in India say it? Look hardest at names of people, companies, places and AI models, Indian words, foreign names, and
   capitals (letters, or a word?). Ordinary English words are nearly always right. The voice is Indian-British: do not "correct" a British sound (`ɑː` in "past").
   Not sure how a name is said? Look it up (how the company or person says it). Still not sure? Leave it, and write it under "Unsure".
4. A wrong one: add it to `SAID` in `said.mjs`, in the right group, in exact sounds. Rules:
   - copy the spelling of sounds from the lines already there: `ˈ` stands before the vowel that is stressed (`dəlˈɑːl`), `ˌ` before a lighter one;
   - every entry has one `ˈ`; no spaces; never respell in letters ("Ay-ther"), never space out capitals;
   - two or three capitals are read as letters by themselves. If they are a word, add them to `WORDS` (and to `SAID` if the sounds are wrong). Four or more
     that should be letters go in `LONG`;
   - matching is by exact spelling, and also covers "…s" and "…'s". Never add an ordinary word that has two readings ("read", "lead", "live").
   - Change nothing the owner decided: Ather `ˈeɪθə`, SEBI `sˈɛbi`, Claude (left as it is).
5. Run step 2 again and read the corrected lines, then `node --test tools/audio/test/kokoro.test.mjs tools/audio/test/names-check.test.mjs`. Both must pass.
6. `node tools/audio/names-check.mjs DATE --done`, and add one line at the top of the list in `voice-log.md`.
7. A number, date or sign that is read wrongly is a rule in `kokoro.mjs`, not a name: do not change it here, write it in the log under "Unsure".

Pushing a changed `said.mjs` records the day again by itself (audio.yml), and only when a word in today's edition is said differently.
