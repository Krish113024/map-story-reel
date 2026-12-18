import { execFileSync as run } from 'node:child_process';
import fs from 'node:fs';

const rate = 44100,
  tau = Math.PI * 2;
const index = (t) => Math.round(rate * t);
function speak(text, filename, voice, duration) {
  const mac = process.platform === 'darwin';
  const wpm = Math.round(Math.max(158, Math.min(215, (60 * text.split(/\s+/).length) / duration)));
  if (process.env.TTS_SCRIPT) run('python3', [process.env.TTS_SCRIPT, text, filename, voice || process.env.TTS_VOICE || 'am_michael']);
  else if (mac) run('say', ['-v', voice || 'Samantha', '-r', String(wpm), '-o', filename, '--', text]);
  else run('espeak-ng', ['-v', voice || 'en-us', '-s', String(wpm), '-w', filename, '--', text]);
  const decode = (filter) => {
    const bytes = run(
      'ffmpeg',
      ['-loglevel', 'error', '-i', filename, '-af', filter, '-ac', '1', '-ar', '44100', '-f', 'f32le', '-'],
      { maxBuffer: 48 * 1024 * 1024 },
    );
    return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
  };
  const trim =
    'silenceremove=start_periods=1:start_threshold=-52dB:start_silence=0.014,areverse,silenceremove=start_periods=1:start_threshold=-52dB:start_silence=0.045,areverse';
  let pcm = decode(trim);
  if (!pcm.length) throw Error('No speech for ' + text);
  const tempo = pcm.length / index(duration);
  if (tempo > 1 || tempo < 0.85) pcm = decode(trim + ',atempo=' + Math.max(0.8, tempo));
  return pcm;
}

// Neural voice mode: every line is spoken once at its natural pace; the plan is retimed to follow the voice.
export function prepare(plan, dir, voice) {
  const lines = plan.lines.map(([t, text, pause]) => ({ t, text, pause: pause ?? 0.32 }));
  const jobs = lines.map((l, i) => ({ text: l.text, out: dir + '/L' + i + '.wav' }));
  fs.writeFileSync(dir + '/jobs.json', JSON.stringify(jobs));
  run('python3', [process.env.TTS_SCRIPT, '--batch', dir + '/jobs.json', voice || process.env.TTS_VOICE || 'am_michael'], { stdio: 'inherit' });
  const trim =
    'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse';
  const pcms = jobs.map((j) => {
    const bytes = run('ffmpeg', ['-loglevel', 'error', '-i', j.out, '-af', trim, '-ac', '1', '-ar', '44100', '-f', 'f32le', '-'], { maxBuffer: 96 * 1024 * 1024 });
    const pcm = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
    let peak = 0.01;
    for (const v of pcm) peak = Math.max(peak, Math.abs(v));
    return pcm.map((v) => (v * 0.87) / peak);
  });
  const oldT = lines.map((l) => l.t).concat(plan.duration);
  const newT = [];
  let cur = lines[0].t;
  lines.forEach((l, i) => {
    newT.push(cur);
    cur += pcms[i].length / rate + l.pause;
  });
  newT.push(cur - lines[lines.length - 1].pause + 0.8);
  const map = (t) => {
    if (t <= oldT[0]) return t;
    let i = 0;
    while (i < lines.length - 1 && oldT[i + 1] <= t + 1e-9) i++;
    const k = (t - oldT[i]) / (oldT[i + 1] - oldT[i]);
    return newT[i] + k * (newT[i + 1] - newT[i]);
  };
  for (const sh of plan.shots) {
    const a = sh.at;
    for (const key of ['fire', 'stamp']) if (sh[key] != null) sh[key] = map(a + sh[key]) - map(a);
    if (sh.rows) sh.rows = sh.rows.map((r) => [map(a + r[0]) - map(a), ...r.slice(1)]);
  }
  for (const sh of plan.shots) sh.at = map(sh.at);
  plan.shots[0].at = 0;
  plan.lines = lines.map((l, i) => [newT[i], l.text]);
  plan.duration = Math.round(newT[lines.length] * 100) / 100;
  plan._pcm = pcms;
  return plan;
}

export function score(plan, dir, voice, end) {
  const track = new Float32Array(index(end));
  function note(time, len, hz, amp, slide = 0) {
    let a = index(time),
      n = index(len);
    for (let j = 0; j < n && a + j < track.length; j++) {
      const x = j / n,
        phase = ((tau * j) / rate) * (hz + slide * x * 0.5);
      track[a + j] +=
        amp * Math.min(1, j / 125) * Math.pow(1 - x, 2.4) * (Math.sin(phase) + 0.19 * Math.sin(phase * 2));
    }
  }
  // Plucked marimba, bass and kick. The same seed and timeline always produce the same mix.
  if (plan.music !== false)
    for (let i = 0; i < end * 4; i++) {
      const root = [164.81, 146.83, 130.81, 123.47][Math.floor(i / 8) % 4],
        n = [0, 7, 12, 15, 12, 7, 15, 19][i % 8];
      note(i / 4, 0.36, root * 2 ** (n / 12), 0.047);
      if (i % 2 === 0) {
        note(i / 4, 0.42, root / 2, 0.075);
        note(i / 4, 0.154, 109, 0.105, -96);
      }
      if (i % 4 === 3) note(i / 4 + 0.13, 0.109, root * 4, 0.019);
    }
  if (plan.effects !== false)
    for (const { scene, at, question, rows, fire, stamp, slam } of plan.shots) {
      if (fire != null) {
        note(at + fire, 0.35, 150, 0.35, -110);
        note(at + fire, 0.09, 2400, 0.14, -2000);
      }
      if (stamp != null) note(at + stamp, 0.22, 110, 0.3, -70);
      if (slam) note(at, 0.25, 120, 0.3, -80);
      if (scene === 'warship') note(at, 0.9, 90, 0.08, 40);
      if (scene === 'outside') {
        note(at, 0.57, 985, 0.117, -900);
        note(at + 0.54, 0.32, 128, 0.19, -106);
      }
      if (scene === 'locator' || scene === 'ocean') note(at, 0.64, 180, 0.09, 680);
      if (question) note(at + 0.07, 0.39, 486, 0.125, 578);
      if (rows)
        for (const [dt] of rows) {
          note(at + dt, 0.16, 774, 0.105);
          note(at + dt + 0.093, 0.21, 1110, 0.081);
        }
    }
  plan.words = [];
  for (const [i, [at, line]] of plan.lines.entries()) {
    if (at >= end) break;
    const duration = (plan.lines[i + 1]?.[0] ?? plan.duration) - at - 0.035;
    if (duration <= 0) throw Error('Use increasing narration times inside the video.');
    const pcm = plan._pcm ? plan._pcm[i] : speak(line, dir + (process.platform === 'darwin' && !process.env.TTS_SCRIPT ? '/line.aiff' : '/line.wav'), voice, duration);
    let peak = plan._pcm ? 0.87 : 0.01;
    if (!plan._pcm) for (const v of pcm) peak = Math.max(peak, Math.abs(v));
    const n = Math.min(plan._pcm ? pcm.length : index(duration), pcm.length, track.length - index(at));
    for (let j = 0; j < n; j++) track[index(at) + j] += ((pcm[j] * 0.87) / peak) * Math.min(1, (n - j) / 300);
    const words = line.trim().split(/\s+/),
      weights = words.map((w) => Math.sqrt(w.length + 1) + (/[.,!?]$/.test(w) ? 0.8 : 0));
    const step = n / rate / weights.reduce((a, b) => a + b, 0);
    let cursor = at;
    for (const [j, w] of words.entries()) {
      const next = cursor + weights[j] * step;
      plan.words.push([cursor, next, w.replace(/[.,!?]/g, '').toLowerCase()]);
      cursor = next;
    }
  }
  for (let j = 0; j < track.length; j++)
    track[j] = Math.tanh(track[j] * 1.42) * Math.min(1, (track.length - j) / 1400);
  const file = dir + '/mix.raw';
  fs.writeFileSync(file, Buffer.from(track.buffer));
  return file;
}
