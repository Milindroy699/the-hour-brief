# Free text to speech on this machine (Kokoro-82M, Apache 2.0): kokoro.py JOB.json   (made and read by kokoro.mjs)
# JOB: {model, voices, voice: "hf_alpha:0.55+bf_emma:0.45" (one voice, or a mix), speed, items: [{text, out}]}
# In a text, {Ather|ˈeɪθə} is a word with its exact sounds (said.mjs, sounds.py).
import json, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
from sounds import maker
j = json.load(open(sys.argv[1])); k = Kokoro(j['model'], j['voices']); parts = [p.split(':') for p in j['voice'].split('+')]
w = [float(p[1]) if len(p) > 1 else 1.0 for p in parts]; style = sum(k.get_voice_style(p[0]) * (x / sum(w)) for p, x in zip(parts, w))
say = maker(k.tokenizer)
for n, it in enumerate(j['items']):
    y, sr = k.create(say(it['text']), voice=style, speed=j['speed'], is_phonemes=True)
    loud = np.where(np.abs(y) > 0.01)[0]                         # the same short breath before and after every piece
    if len(loud): y = y[max(0, loud[0] - int(.04 * sr)):loud[-1] + int(.12 * sr)]
    sf.write(it['out'], y, sr, subtype='PCM_16'); print(n + 1, 'of', len(j['items']), round(len(y) / sr, 1), 's', flush=True)
