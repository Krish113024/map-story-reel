import os, sys, json, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro(os.path.join(os.environ.get('KOKORO_DIR','.'),'kokoro.onnx'), os.path.join(os.environ.get('KOKORO_DIR','.'),'voices.bin'))
def say(text, out, voice):
    s, sr = k.create(text, voice=voice, speed=1.05, lang='en-us')
    sf.write(out, s, sr)
if sys.argv[1] == '--batch':
    jobs = json.load(open(sys.argv[2]))   # [{text,out}]
    for j in jobs: say(j['text'], j['out'], sys.argv[3])
else:
    say(sys.argv[1], sys.argv[2], sys.argv[3])
