# Text -> the sounds the free voice will make, with the exact ones from said.mjs put in ({Ather|ˈeɪθə}). Used by kokoro.py; run on its
# own it needs no voice model: sounds.py TEXTS.json (a list) prints one line of sounds a text (names-check.mjs reads it).
import json, re, sys
MARK = re.compile(r"\{([^|{}]*)\|([^{}]*)\}(['’]?s\b)?")
def maker(tokenizer):
    ph = lambda t: tokenizer.phonemize(t, 'en-gb')
    def sounds(text):   # a made-up word holds the place, so the sentence keeps its flow and "a/an/the" fit; then the exact sounds go in
        marks = [(a, p + ('' if not s else 'ɪz' if re.search('[szʃʒ]$', p) else 's' if re.search('[ptkfθ]$', p) else 'z')) for a, p, s in MARK.findall(text)]
        first = lambda p: 'Ibbazob' if re.match('[ˈˌ]?[aeiouæɐɑɒɔəɛɜɪʊʌ]', p) else 'Zibbazob'
        loose = lambda w: '[ˈˌ]?' + '[ˈˌ]?'.join(re.sub('[ˈˌ]', '', ph(w)))
        out = ph(MARK.sub(lambda m: first(m[2]), text)); hold = re.compile(loose('Zibbazob') + '|' + loose('Ibbazob'))
        if len(hold.findall(out)) != len(marks): print('sounds: could not place', [a for a, _ in marks], flush=True); return ph(MARK.sub(lambda m: m[1] + (m[3] or ''), text))
        it = iter(marks); return hold.sub(lambda m: next(it)[1], out)
    return sounds
if __name__ == '__main__':
    from kokoro_onnx.tokenizer import Tokenizer
    say = maker(Tokenizer())
    for t in json.load(open(sys.argv[1])): print(say(t))
