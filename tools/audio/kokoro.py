# Free text to speech on this machine (Kokoro-82M, Apache 2.0): kokoro.py JOB.json   (made and read by kokoro.mjs)
# JOB: {model, voices, voice: "hf_alpha:0.55+bf_emma:0.45" (one voice, or a mix), speed, items: [{text, out}]}
# In a text, {Ather|ˈeɪθə} is a word with its exact sounds (said.mjs).
import json, re, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
j = json.load(open(sys.argv[1])); k = Kokoro(j['model'], j['voices']); parts = [p.split(':') for p in j['voice'].split('+')]
w = [float(p[1]) if len(p) > 1 else 1.0 for p in parts]; style = sum(k.get_voice_style(p[0]) * (x / sum(w)) for p, x in zip(parts, w))
ph = lambda t: k.tokenizer.phonemize(t, 'en-gb')
MARK = re.compile(r"\{([^|{}]*)\|([^{}]*)\}(['’]?s\b)?")
def sounds(text):   # a made-up word holds the place, so the sentence keeps its flow and "a/an/the" fit; then the exact sounds go in
    marks = [(a, p + ('' if not s else 'ɪz' if re.search('[szʃʒ]$', p) else 's' if re.search('[ptkfθ]$', p) else 'z')) for a, p, s in MARK.findall(text)]
    first = lambda p: 'Ibbazob' if re.match('[ˈˌ]?[aeiouæɐɑɒɔəɛɜɪʊʌ]', p) else 'Zibbazob'
    loose = lambda w: '[ˈˌ]?' + '[ˈˌ]?'.join(re.sub('[ˈˌ]', '', ph(w)))
    out = ph(MARK.sub(lambda m: first(m[2]), text)); hold = re.compile(loose('Zibbazob') + '|' + loose('Ibbazob'))
    if len(hold.findall(out)) != len(marks): print('sounds: could not place', [a for a, _ in marks], flush=True); return ph(MARK.sub(lambda m: m[1] + (m[3] or ''), text))
    it = iter(marks); return hold.sub(lambda m: next(it)[1], out)
if __name__ == '__main__' and len(sys.argv) > 2: [print(sounds(i['text'])) for i in j['items']]; sys.exit()   # --sounds: only show them
for n, it in enumerate(j['items']):
    y, sr = k.create(sounds(it['text']), voice=style, speed=j['speed'], is_phonemes=True)
    loud = np.where(np.abs(y) > 0.01)[0]                         # the same short breath before and after every piece
    if len(loud): y = y[max(0, loud[0] - int(.04 * sr)):loud[-1] + int(.12 * sr)]
    sf.write(it['out'], y, sr, subtype='PCM_16'); print(n + 1, 'of', len(j['items']), round(len(y) / sr, 1), 's', flush=True)
