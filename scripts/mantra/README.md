# Great Compassion timing review

Run `python3 scripts/mantra/review.py` from the repository root and open
http://127.0.0.1:8782/ on the same computer. No model is needed for review.
The editor decodes the local HQ recording. It stores changes in browser local
storage for this origin and set of draft cuts. Export before clearing storage.

Use **Next flagged start** to prioritise uncertain cuts. Listen with context
and in isolation. Move either gold marker or use the millisecond buttons.
Check adjacent lines after moving a cut. Finish all 87 lines before exporting
the reviewed array of [start, end] pairs in original recording seconds.
The editor does not modify the app. Draft exports contain extra review
metadata and are not production timing files.

With Astro dev running, open
`/mantra-practice/?mantra=greatCompassion&timings=draft` to try the generated
draft. This reads the checked-in draft, without browser edits. The production
player ignores the query. Import a complete review with
`node scripts/mantra/import-reviewed.mjs /path/to/export.json`.
The regular player reads the validated intervals from
`src/data/GreatCompassionTimings.json` for the HQ v2 recording.
The importer accepts the reviewed array or a draft with every line checked.
Recheck timing if the recording changes.

## Reproduce the original draft

Only regenerate for the current HQ take. The tempo filter, initial lead-in
and text parser are specific to this file. Regeneration overwrites draft.json.
Use an isolated Python environment with numpy, scipy, soundfile and onnxruntime.
Download the quantized MMS forced aligner and its vocabulary separately.
The model stays outside the site. See the model repository for licence terms.

```sh
mkdir -p /tmp/gcm-align
base=https://huggingface.co/onnx-community/mms-300m-1130-forced-aligner-ONNX/resolve/2100fb247d8e43962eef24491597fbeb8b469531
curl -fL "$base/onnx/model_int8.onnx" -o /tmp/gcm-align/mms.onnx
curl -fL "$base/vocab.json" -o /tmp/gcm-align/vocab.json
python3 scripts/mantra/align.py /tmp/gcm-align
```

The model supplies character probabilities for both romanisations. The
script compares CTC paths, estimates local tempo from Pinyin starts and
looks for quiet cuts around beat positions. The check list uses zero-based
indices. Unflagged boundaries still need listening review. Use `--reuse`
only with unchanged recording and model to reuse saved probabilities.
