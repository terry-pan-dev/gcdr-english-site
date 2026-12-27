"""Offline Great Compassion alignment. Writes a draft only."""
import argparse
import json
import re
from pathlib import Path

import numpy as np
import onnxruntime as ort
import soundfile as sf
from scipy.signal import resample_poly
from scipy.special import log_softmax

ROOT = Path(__file__).resolve().parents[2]
AUDIO = ROOT / "public/assets/audio/great_compassion_mantra_HQ.mp3"
TEXT = ROOT / "src/data/MantraTextGreatCompassion.ts"


def emissions(model, x):
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 4
    session = ort.InferenceSession(str(model), opts, providers=["CPUExecutionProvider"])
    # Overlapping context keeps the edge frames out of each internal join.
    chunks = []
    for start in range(0, len(x), 160000):
        left = max(0, start - 32000)
        segment = x[left:start+192000]
        segment = (segment - segment.mean()) / (segment.std() + 1e-7)
        inputs = {i.name: (segment[None].astype('float32') if i.name == 'input_values'
                           else np.ones((1,len(segment)), dtype='int64')) for i in session.get_inputs()}
        logits = session.run(None, inputs)[0][0]
        offset = (start-left)//320
        chunks.append(logits[offset:offset+500])
    return log_softmax(np.concatenate(chunks), axis=1)


def align(scores, vocab, lines):
    # CTC Viterbi states alternate blanks and required characters.
    text = ''.join(lines).replace(' ', '')
    states = np.zeros(len(text)*2+1, dtype=int)
    states[1::2] = [vocab[c] for c in text]
    can_skip = np.zeros_like(states, dtype=bool)
    can_skip[2:] = (states[2:] != 0) & (states[2:] != states[:-2])
    back = np.zeros((len(scores),len(states)),dtype=np.uint8)
    prev = np.full(len(states), -np.inf)
    prev[0] = 0
    for t, frame in enumerate(scores):
        choices = np.stack([prev, np.r_[-np.inf,prev[:-1]],
                            np.where(can_skip,np.roll(prev,2),-np.inf)])
        back[t] = choices.argmax(axis=0)
        prev = choices.max(axis=0) + frame[states]
    k = len(states)-2 + int(prev[-1]>prev[-2])
    assert np.isfinite(prev[k])
    print('mean log likelihood', round(prev[k]/len(scores),3))
    path = np.empty(len(scores),dtype=int)
    for t in reversed(range(len(scores))):
        path[t] = k
        k -= int(back[t,k])
    chars = np.searchsorted(path, np.arange(1,len(states),2))
    offsets = np.cumsum([0]+[len(line.replace(' ','')) for line in lines[:-1]])
    return chars[offsets]*.02+.0125


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--reuse",action="store_true")
    parser.add_argument('directory',type=Path,help='model and vocab directory')
    args = parser.parse_args()
    folder = args.directory
    vocab = json.loads((folder/'vocab.json').read_text())
    lines = re.findall(r'^  "([^"]+)",',TEXT.read_text(),re.M)
    assert len(lines)==174
    x,sr = sf.read(AUDIO,always_2d=True)
    duration = len(x)/sr
    x = resample_poly(x.mean(axis=1),16000,sr)
    scores = np.load(folder/"emissions.npy") if args.reuse else emissions(folder/'mms.onnx',x)
    np.save(folder/'emissions.npy',scores)
    print(scores.shape)
    candidates = [align(scores,vocab,script) for script in (lines[:87],lines[87:])]
    np.save(folder/'candidates.npy',candidates)

    # This take has one syllable per beat. Use robust local tempo fits to
    # reject multi-beat CTC slips in the repeated "suo po he" passages.
    syllables = np.cumsum([0]+[len(line.split()) for line in lines[:86]])
    a,b = candidates
    grid = []
    for beat in syllables:
        nearby = np.argsort(abs(syllables-beat))[:12]
        i,j = np.triu_indices(len(nearby),1)
        i,j = nearby[i], nearby[j]
        slopes = (a[j]-a[i])/(syllables[j]-syllables[i])
        good = slopes[(slopes>.253)&(slopes<.263)]
        slope = np.median(good) if len(good) else .258
        estimates = (a + (beat-syllables)*slope)[nearby]
        # Restrict the fit to the observed tempo envelope of this recording.
        grid.append(np.median(estimates[abs(estimates-(.55+beat*.258))<.145]))
    grid = np.array(grid)
    assert np.isfinite(grid).all()
    # Look for a low energy cut near the onset, favouring a small lead-in.
    energy = np.sqrt(np.maximum(0,np.convolve(x*x,np.ones(400)/400,'same')))
    starts = []
    for t in grid:
        offsets = np.arange(-.070,.016,.001)
        rms = energy[np.round((t+offsets)*16000).astype(int)]
        cost = rms/(np.median(rms)+1e-8) + .45*((offsets+.03)/.04)**2
        starts.append(round(float(t+offsets[cost.argmin()]),3))
    starts[0] = 0.35
    starts.append(round(duration,3))
    assert min(np.diff(starts))>.12
    flags = np.where((abs(a-b)>.075)|(abs(grid-a)>.08)|(abs(grid-b)>.08))[0]
    # Line 51 had an ambiguous acoustic match with line 62.
    flags = np.union1d(flags, [50])
    draft = dict(starts=starts, pinyin=lines[:87], phonetic=lines[87:],
                 check=flags.tolist(), recording=AUDIO.name)
    Path(__file__).with_name('draft.json').write_text(json.dumps(draft,indent=2)+'\n')
    print("Review starts (1-based):", flags+1)
