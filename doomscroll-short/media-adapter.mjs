#!/usr/bin/env node
// Project-local Gemini speech adapter for doomscroll-short.
// Same one-request, no-retry discipline as the bundled gemini-media.mjs, but
// accepts any audio/* native payload (verified: gemini-3.8-flash-tts -> audio/wav).
// Image generation still uses the bundled adapter unchanged.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const [kind, ...args] = process.argv.slice(2);
const value = flag => args[args.indexOf(flag) + 1];
const required = flag => { if (!args.includes(flag) || !value(flag) || value(flag).startsWith('--')) throw new Error(`Required ${flag}`); return value(flag); };

async function main() {
  if (kind !== 'speech') throw new Error('This local adapter handles speech only; use bundled adapter for images');
  if (args.includes('--direction')) throw new Error('Named voice without extra voice/style instructions; remove --direction');
  if (!args.includes('--allow-network')) throw new Error('Network disabled; require explicit --allow-network after user authorization');
  const key = process.env.GEMINI_API_KEY; if (!key) throw new Error('Set GEMINI_API_KEY in the environment; never paste keys in chat');
  const model = required('--model'); if (!/^[a-zA-Z0-9._-]+$/.test(model)) throw new Error('Invalid model ID');
  const output = path.resolve(required('--output')), receipt = `${output}.request.json`;
  if (fs.existsSync(output) || fs.existsSync(receipt)) throw new Error('Output or prior request receipt exists; inspect it before any retry');
  const input = fs.readFileSync(required('--text'), 'utf8');
  const parts = [{ text: input }];
  const config = { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: required('--voice') } } } };
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const record = { kind, model, requested_at: new Date().toISOString(), request_id: crypto.randomUUID(), status: 'submitted_or_unknown', warning: 'One request only; inspect provider history before retrying' };
  fs.writeFileSync(receipt, JSON.stringify(record, null, 2), { flag: 'wx' });
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: config }), signal: AbortSignal.timeout(180000)
    });
    if (!response.ok) throw new Error(`Provider HTTP ${response.status}; response body deliberately omitted (see request receipt)`);
    const data = await response.json();
    const candidates = data.candidates?.[0]?.content?.parts || [];
    const payload = candidates.map(p => p.inlineData || p.inline_data).find(p => p && (p.mimeType || '').startsWith('audio/'));
    if (!payload?.data) throw new Error('No native audio payload returned; inspect provider history');
    // Store the native container as-is; ffmpeg in the assembly step re-containers to PCM WAV.
    const ext = (payload.mimeType || '').includes('wav') ? '.raw.wav' : ((payload.mimeType || '').includes('mpeg') || (payload.mimeType || '').includes('mp3')) ? '.raw.mp3' : '.raw.bin';
    const bytes = Buffer.from(payload.data, 'base64');
    fs.writeFileSync(output.replace(/\.wav$/i, ext), bytes, { flag: 'wx' });
    Object.assign(record, { status: 'complete', nativeMime: payload.mimeType, bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') });
  } catch (e) { record.status = 'failed_or_unknown'; record.error = e.message; throw e; }
  finally { fs.writeFileSync(receipt, JSON.stringify(record, null, 2)); }
  console.log(JSON.stringify({ output: record.nativeMime || 'audio' }));
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
