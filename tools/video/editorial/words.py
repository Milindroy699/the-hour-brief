# python words.py voice.wav  ->  [[word, start, end], ...] on stdout. Free, runs on this computer (faster-whisper, base.en).
# No hint text on purpose: given the headline, Whisper skipped the sentence that repeats it (2026-12-29).
import json, sys, subprocess, numpy as np
from faster_whisper import WhisperModel
a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], capture_output=True, check=True).stdout, np.int16).astype(np.float32) / 32768
seg, _ = WhisperModel('base.en', compute_type='int8').transcribe(a, word_timestamps=True)
print(json.dumps([[w.word.strip(), round(w.start, 3), round(w.end, 3)] for s in seg for w in s.words]))
