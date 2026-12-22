// Transcription des vocaux sur l'appareil. Le modèle est téléchargé une fois ; la voix ne quitte pas le téléphone.
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
env.allowLocalModels = false;
let p = null;
const load = () => p ??= pipeline('automatic-speech-recognition', 'onnx-community/whisper-base', { device: 'wasm', dtype: 'q8',
  progress_callback: (() => { const f = {}; return e => { if (e.status === 'progress' && /onnx$/.test(e.file)) { f[e.file] = [e.loaded, e.total]; const v = Object.values(f); postMessage({ load: v.reduce((a, x) => a + x[0], 0) / Math.max(77e6, v.reduce((a, x) => a + x[1], 0)) }); } }; })()
}).catch(e => { p = null; throw e; });
let chain = Promise.resolve();
onmessage = ({ data: { id, pcm, lang } }) => { chain = chain.then(async () => {
  try {
    const run = await load(); postMessage({ id, start: true });
    const r = await run(pcm, { language: lang, task: 'transcribe', chunk_length_s: 30, stride_length_s: 5 });
    postMessage({ id, text: (r.text || '').trim() });
  } catch (e) { postMessage({ id, error: String(e?.message || e) }); }
}); };
