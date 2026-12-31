# Feeling for the conversation episode (talk.mjs): each piece is spoken by Kokoro, then its melody is moved, stretched and made louder or
# softer (Praat's PSOLA, free). lively.py JOB.json   needs: pip install kokoro-onnx soundfile praat-parselmouth
# JOB: {model, voices, items: [{text, out, voice, prosody, speed, pitch (semitones), range (1 = as spoken), db}]}
# voice is who speaks; prosody ("af_heart:0.5") lends that much of a livelier voice's way of speaking, not its sound.
import json, sys, numpy as np, soundfile as sf, parselmouth
from parselmouth.praat import call
from kokoro_onnx import Kokoro
from sounds import maker
LEVEL = 0.075                                                    # every piece starts from the same loudness, then its mood moves it
def move(y, sr, semis, rng):
    y = y.astype(np.float64); snd = parselmouth.Sound(y, sr); lo, hi = 65, 420
    f = snd.to_pitch(pitch_floor=lo, pitch_ceiling=hi); hz = f.selected_array['frequency']; t = f.xs(); on = hz > 0
    if on.sum() < 8: return y
    mid = np.median(hz[on]); dev = 12 * np.log2(np.where(on, hz, mid) / mid)
    # a bigger melody without squeaks: beyond 7 semitones the stretch fades out
    new = np.sign(dev) * np.minimum(np.abs(dev) * rng, np.maximum(np.abs(dev), 7)) + semis
    m = call(snd, 'To Manipulation', 0.01, lo, hi); tier = call('Create PitchTier', 'p', 0, snd.duration)
    for a, v, o in zip(t, new, on):
        if o: call(tier, 'Add point', float(a), float(np.clip(mid * 2 ** (v / 12), 60, 480)))
    call([tier, m], 'Replace pitch tier'); z = call(m, 'Get resynthesis (overlap-add)').values[0]
    # a voice that rises also gets louder: up to 2.5 dB on the peaks, a little less in the dips
    e = np.interp(np.arange(len(z)) / sr, t[on], np.clip(dev[on] * 0.45 * rng, -1.5, 2.5)); w = int(.08 * sr); e = np.convolve(np.pad(e, w, mode='edge'), np.ones(w) / w, 'same')[w:-w]
    return z * 10 ** (e / 20)
if __name__ == '__main__':
    j = json.load(open(sys.argv[1])); k = Kokoro(j['model'], j['voices']); say = maker(k.tokenizer); made = {}
    def style(voice, prosody):
        if (voice, prosody) not in made:
            p = [x.split(':') for x in voice.split('+')]; w = [float(x[1]) for x in p]; s = sum(k.get_voice_style(x[0]) * (q / sum(w)) for x, q in zip(p, w)).copy()
            if prosody: d, q = prosody.split(':'); q = float(q); s[..., 128:] = (1 - q) * s[..., 128:] + q * k.get_voice_style(d)[..., 128:]
            made[voice, prosody] = s.astype(np.float32)
        return made[voice, prosody]
    for it in j['items']:
        y, sr = k.create(say(it['text']), voice=style(it['voice'], it.get('prosody')), speed=it['speed'], is_phonemes=True)
        loud = np.where(np.abs(y) > 0.01)[0]
        if len(loud): y = y[max(0, loud[0] - int(.04 * sr)):loud[-1] + int(.1 * sr)]
        y = move(y, sr, it['pitch'], it['range']); h = int(.03 * sr); r = np.sqrt([np.mean(y[i:i + h] ** 2) for i in range(0, len(y) - h, h)]); r = r[r > r.max() * .1]
        y = y * LEVEL / np.sqrt(np.mean(r ** 2)) * 10 ** (it['db'] / 20); peak = np.abs(y).max()
        if peak > .9: y = np.where(np.abs(y) > .7, np.sign(y) * (.7 + .25 * np.tanh((np.abs(y) - .7) / .25)), y)
        sf.write(it['out'], y, sr, subtype='PCM_16')
    print(len(j['items']), 'pieces')
