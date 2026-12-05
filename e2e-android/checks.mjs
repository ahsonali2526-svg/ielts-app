/**
 * The checks, in the order they run. They share one app: onboarding early on makes the profile the later checks use,
 * and "reset" near the end wipes it. Each check takes screenshots; any uncaught error in the app fails the check
 * it happened in.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  ERROR_BOUNDARY, PKG, adb, appPid, press, dismissCelebrations, answerPickers, answerMatchPairs, bodyText, exerciseLoop, fillVisible, go, has, installSoundSpy, readSoundSpy,
  repoPath, screencap, settle, sh, sleep, tap, tapText, uiDump, uiFind, uiTap, visible, waitText,
} from './lib.mjs';

const manifest = () => JSON.parse(fs.readFileSync(repoPath('src/content/generated/manifest.json'), 'utf8'));

/** Fails the check when the screen shows the error card or nothing at all. */
async function assertScreen(t, label) {
  const text = await bodyText(t.page);
  if (!text) t.fail(`${label}: blank screen`);
  else if (ERROR_BOUNDARY.test(text)) t.fail(`${label}: error screen shown (${text.slice(0, 200)})`);
  return text;
}

const ESSAY = [
  'Some people believe that schools should stop using written examinations and judge pupils only on projects completed during the year. In my opinion, coursework has real benefits, but removing exams completely would be a mistake.',
  'On the one hand, projects reward steady effort and allow pupils to show skills that a timed paper cannot measure. For example, a science project lets a student plan an experiment, collect data over several weeks and explain what went wrong. These are abilities that employers value, and pupils who become nervous in an exam hall often perform far better when they can work at their own pace.',
  'On the other hand, coursework is much harder to check. Parents, older siblings or even paid tutors can help with an assignment, and some pupils now use online tools to write whole essays. A written examination, taken in silence and under supervision, is still the fairest way to see what a pupil can do alone. Moreover, universities need results they can compare between schools, and exam grades provide this.',
  'In conclusion, I agree that projects deserve a larger place in how pupils are assessed, because they measure useful skills. However, written examinations should remain, since they are reliable and fair. A balance of the two methods would serve pupils, teachers and universities best.',
].join('\n\n');

export const checks = [
  {
    id: 'device',
    title: 'Device, WebView and text-to-speech engines',
    only: 'android',
    timeout: 120000,
    async run(t) {
      const f = t.d.facts;
      f['Device'] = [sh('getprop ro.product.model'), sh('getprop ro.build.version.release'), `API ${sh('getprop ro.build.version.sdk').trim()}`, sh('getprop ro.product.cpu.abi')].map((s) => s.trim()).join(', ');
      f['WebView'] = (sh('dumpsys webviewupdate').match(/Current WebView package.*$/m) ?? [''])[0] + '\n' + sh('dumpsys package com.google.android.webview | grep -m2 versionName');
      f['TTS engines installed (TTS_SERVICE)'] = sh('pm query-services -a android.intent.action.TTS_SERVICE') + '\n' + sh('cmd package query-services -a android.intent.action.TTS_SERVICE --brief');
      f['TTS settings'] = ['tts_default_synth', 'tts_default_locale', 'tts_default_rate'].map((k) => `${k} = ${sh(`settings get secure ${k}`).trim()}`).join('\n');
      f['Speech recognition services'] = sh('cmd package query-services -a android.speech.RecognitionService --brief');
      f['App package'] = sh(`dumpsys package ${PKG} | grep -E "versionName|versionCode|flags=|DEBUGGABLE" | head -5`);
      t.note(`Device: ${f['Device']}`);
      t.note(`WebView: ${f['WebView'].replace(/\s+/g, ' ').trim()}`);
      t.note(`Default TTS engine: ${sh('settings get secure tts_default_synth').trim()}`);
      if (!/service|tts/i.test(f['TTS engines installed (TTS_SERVICE)'])) t.fail('No text-to-speech engine is installed on this emulator image');
    },
  },
  {
    id: 'first-launch',
    title: 'First launch shows the welcome screen',
    timeout: 180000,
    async run(t) {
      await t.d.launch({ clear: true });
      if (t.d.android) {
        // The splash screen should be gone and the WebView drawing.
        await t.screen('first-launch-phone');
      }
      const text = await waitText(t.page, /Welcome to Cloud Nine|Let's begin/, 30000);
      await t.shot('welcome');
      if (!/Let's begin/.test(text)) t.fail('No "Let\'s begin" button on the first screen');
      await assertScreen(t, 'welcome');
    },
  },
  {
    id: 'onboarding',
    title: 'Onboarding and the placement test (all parts), then the result',
    timeout: 600000,
    async run(t) {
      const p = t.page;
      await tap(p, /Let's begin/);
      await p.getByPlaceholder(/For example/).fill('Tester');
      await onboardingNext(t, 'name');
      await tapText(p, 'Academic');
      await onboardingNext(t, 'test type');
      await t.shot('onboarding-target');
      await onboardingNext(t, 'target band');
      await welcomeTo(t, 5);
      await tap(p, /I don't know yet/, { role: 'radio' });
      await tap(p, /Start the test/);
      await t.shot('placement-intro');
      await tap(p, /Start the test/);

      // Part 1: grammar and vocabulary.
      await tap(p, /^Start$/);
      const l1 = await exerciseLoop(p, { stop: /Part 2 of 5/, max: 30 });
      t.note(`Grammar part: ${l1.join(', ')}`);
      if (!l1.includes('stop')) t.fail('Grammar part did not reach Part 2');

      // Part 2: reading.
      await tap(p, /^Start$/);
      await t.shot('placement-reading');
      await answerQuestionSet(t, 'placement reading');
      await finishSet(t, /Finish reading/);
      await waitText(p, /Part 3 of 5/, 20000).catch((e) => t.fail(`Reading part did not reach Part 3: ${e.message}`));

      // Part 3: listening (the phone reads the recording aloud).
      await tap(p, /^Start$/);
      await installSoundSpy(p);
      await t.shot('placement-listening');
      const startRec = await waitEnabled(p, /Start recording/, 40000);
      if (startRec) {
        await tap(p, /Start recording/);
        await sleep(8000);
        const spy = await readSoundSpy(p);
        t.note(`Listening part sound: ${JSON.stringify(spy)}`);
        await t.shot('placement-listening-playing');
        const txt = await bodyText(p);
        if (/No English voice found|cannot speak|can't speak/i.test(txt)) t.fail('Placement listening: the app says the phone has no English voice');
        if (t.d.android && !(spy.start > 0 || spy.mediaPlaying > 0)) t.fail('Placement listening: no speech or audio started within 8 s of "Start recording"');
      } else {
        t.fail(`Placement listening: "Start recording" stayed disabled or loading for 40 s (${(await bodyText(p)).slice(0, 200)})`);
      }
      await answerQuestionSet(t, 'placement listening');
      await finishSet(t, /Finish listening/);
      await waitText(p, /Part 4 of 5/, 20000).catch((e) => t.fail(`Listening part did not reach Part 4: ${e.message}`));

      // Part 4: writing self-estimate.
      await tap(p, /^Start$/);
      await fillVisible(p);
      await t.shot('placement-writing');
      await tap(p, /Save and continue|Continue/);
      await waitText(p, /Part 5 of 5/, 15000).catch((e) => t.fail(`Writing part did not reach Part 5: ${e.message}`));

      // Part 5: speaking self-estimate (the microphone is optional).
      await tap(p, /^Start$/);
      await t.shot('placement-speaking');
      const l5 = await exerciseLoop(p, { stop: /Your (starting|placement)|placement result|estimated|Your level/i, max: 10, advance: /^(Save and continue|See (my )?results?|Continue|Finish|Done)\b/i });
      t.note(`Speaking part: ${l5.join(', ')}`);
      const result = await bodyText(p);
      await t.shot('placement-result');
      if (!/band/i.test(result)) t.fail('Placement result shows no band');
      t.note(`Result screen: ${result.slice(0, 300)}`);

      // Back to the welcome flow and finish it.
      for (let i = 0; i < 8; i += 1) {
        const text = await bodyText(p);
        if (/Step 6 of 8|When is your test/.test(text)) break;
        const b = await visible(p.getByRole('button', { name: /^(Use this|Continue|Back to setup|Done|Save|Keep)/i }), { enabled: true });
        if (!b) break;
        await press(b);
        await sleep(600);
      }
      await settle(p);
      for (let i = 0; i < 5; i += 1) {
        const text = await bodyText(p);
        if (/Step 6 of 8/.test(text)) await tapText(p, "I haven't booked yet").catch(() => undefined);
        else await fillVisible(p);
        const b = await visible(p.getByRole('button', { name: /^(Continue|Start|Let's go|Go to|Start my plan|Finish)/i }), { enabled: true });
        if (!b) break;
        await t.shot(`onboarding-step-${i + 6}`);
        await press(b);
        await sleep(700);
        if (!(await p.evaluate(() => location.hash)).startsWith('#/welcome')) break;
      }
      await settle(p, 1500);
      const hash = await p.evaluate(() => location.hash);
      await t.shot('after-onboarding');
      if (hash.startsWith('#/welcome')) t.fail(`Onboarding did not finish (still on ${hash}: ${(await bodyText(p)).slice(0, 200)})`);
      else if (!/Tester/.test(await bodyText(p))) t.fail('Home does not greet the learner by name after onboarding');
    },
  },

  {
    id: 'home',
    title: "Home: greeting, hero band, today's plan and daily challenge",
    async run(t) {
      const p = t.page;
      await go(p, '/');
      const text = await assertScreen(t, 'home');
      await t.shot('home-top');
      await p.screenshot({ path: t.d.file('home-full').full, fullPage: true }).then(() => undefined).catch(() => undefined);
      for (const [re, what] of [
        [/Tester/, 'greeting with the name'],
        [/Band|No score yet|Target/i, 'hero band'],
        [/Today|first steps|plan/i, "today's plan"],
        [/Daily challenge/i, 'daily challenge card'],
        [/Your skills/i, 'skills grid'],
      ]) if (!re.test(text)) t.fail(`Home has no ${what}`);
      const link = await visible(p.getByRole('link', { name: /Daily challenge/i }));
      if (!link) t.fail('Daily challenge card is not a link');
      else {
        await press(link);
        await settle(p);
        await t.shot('daily-challenge-open');
        if (!/games\/daily-challenge/.test(await p.evaluate(() => location.hash))) t.fail('Daily challenge card did not open the challenge');
        await assertScreen(t, 'daily challenge');
      }
    },
  },
  {
    id: 'practise-sheet',
    title: 'Practise sheet and each skill hub',
    async run(t) {
      const p = t.page;
      await go(p, '/');
      const targets = ['Listening', 'Reading', 'Writing', 'Speaking', 'Mock tests'];
      for (const name of targets) {
        await tap(p, /^Practise$/);
        await sleep(500);
        if (name === 'Listening') await t.shot('practise-sheet');
        const link = await visible(p.getByRole('link', { name: new RegExp(`^${name}`) }));
        if (!link) {
          t.fail(`Practise sheet has no ${name} link`);
          await p.keyboard.press('Escape').catch(() => undefined);
          continue;
        }
        await press(link);
        await settle(p);
        await t.shot(`hub-${name}`);
        const text = await assertScreen(t, `${name} hub`);
        if (!new RegExp(name.split(' ')[0], 'i').test(text)) t.fail(`${name} hub does not mention ${name}`);
      }
    },
  },
  {
    id: 'phone-voices',
    title: 'Phone voices: English voices listed within 30 s and a sentence is spoken to the end',
    timeout: 150000,
    async run(t) {
      const p = t.page;
      await go(p, '/');
      if (t.d.android) {
        const diag = await p.evaluate(async () => {
          const tts = window.Capacitor?.Plugins?.TextToSpeech;
          if (!tts) return { plugin: false };
          const out = { plugin: true };
          try { out.voices = (await tts.getSupportedVoices()).voices?.map((v) => `${v.voiceURI ?? v.name} (${v.lang})`); } catch (e) { out.voicesError = String(e); }
          try { out.languages = (await tts.getSupportedLanguages()).languages; } catch (e) { out.languagesError = String(e); }
          try { out.enGB = (await tts.isLanguageSupported({ lang: 'en-GB' })).supported; } catch (e) { out.enGBError = String(e); }
          return out;
        });
        t.d.facts['Voices the app plugin sees (TextToSpeech.getSupportedVoices)'] = JSON.stringify(diag, null, 1).slice(0, 5000);
        t.note(`Plugin: ${diag.plugin ? `${diag.voices?.length ?? 0} voices, en-GB supported: ${diag.enGB}` : 'TextToSpeech plugin missing'}${diag.voicesError ? `, error ${diag.voicesError}` : ''}`);
      }
      const hasSynth = await p.evaluate(() => Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance));
      if (!hasSynth) {
        t.fail('window.speechSynthesis is missing in the app');
        return;
      }
      let voices = [];
      const t0 = Date.now();
      while (Date.now() - t0 < 30000) {
        voices = await p.evaluate(() => window.speechSynthesis.getVoices().map((v) => ({ name: v.name, lang: v.lang, uri: v.voiceURI, local: v.localService })));
        if (voices.some((v) => /^en/i.test(v.lang))) break;
        await sleep(1000);
      }
      const english = voices.filter((v) => /^en/i.test(v.lang));
      t.note(`speechSynthesis.getVoices(): ${voices.length} voices, ${english.length} English, after ${Math.round((Date.now() - t0) / 1000)} s`);
      t.d.facts['speechSynthesis.getVoices() in the app'] = voices.map((v) => `${v.name} | ${v.lang} | ${v.uri} | local=${v.local}`).join('\n') || '(none)';
      if (!english.length) t.fail(`No English voice listed within 30 s (${voices.length} voices in all)`);
      const spoke = await p.evaluate(
        (voiceUri) =>
          new Promise((resolve) => {
            const events = [];
            const u = new window.SpeechSynthesisUtterance('This is a short test of the phone voice.');
            const v = window.speechSynthesis.getVoices().find((x) => x.voiceURI === voiceUri);
            if (v) u.voice = v;
            u.lang = v?.lang ?? 'en-GB';
            const done = (r) => resolve({ ...r, events });
            u.onstart = () => events.push('start');
            u.onend = () => done({ ok: true });
            u.onerror = (e) => done({ ok: false, error: String(e?.error ?? e?.detail ?? 'error') });
            setTimeout(() => done({ ok: false, error: 'no end event within 25 s' }), 25000);
            window.speechSynthesis.speak(u);
          }),
        english[0]?.uri ?? null,
      );
      t.note(`speak(): ${JSON.stringify(spoke)}`);
      if (!spoke.ok) t.fail(`Speaking a sentence did not reach "end": ${spoke.error}`);
      await go(p, '/dev/audio');
      await t.shot('audio-diagnostics');
      await go(p, '/settings?section=sound');
      await installSoundSpy(p);
      let test = null;
      for (let i = 0; i < 10 && !test; i += 1) {
        test = await visible(p.getByRole('button', { name: /Test the voice/ }), { enabled: true });
        if (!test) await sleep(1000);
      }
      if (test) {
        await press(test);
        await sleep(6000);
        const spy = await readSoundSpy(p);
        t.note(`Settings "Test the voice": ${JSON.stringify(spy)}`);
        await t.shot('settings-test-voice');
        if (!(spy.start > 0 || spy.mediaPlaying > 0)) t.fail('Settings "Test the voice" did not start any speech or audio');
      } else {
        await t.shot('settings-sound-no-test-button');
        t.fail(`Settings has no "Test the voice" button (${await p.evaluate(() => location.hash)}: ${(await bodyText(p)).slice(0, 200)})`);
      }
    },
  },
  {
    id: 'listening',
    title: 'Listening practice end to end: audio plays, answers marked',
    timeout: 240000,
    async run(t) {
      const p = t.page;
      await go(p, '/listening/ls-t01-p1');
      await t.shot('listening-intro');
      await tapText(p, 'Practice');
      await installSoundSpy(p);
      await tap(p, /Start listening/, { wait: 1500 });
      const turnOf = async () => Number(((await bodyText(p)).match(/Turn (\d+) of \d+/) ?? [])[1] ?? 0);
      const firstTurn = await turnOf();
      await sleep(15000);
      const spy = await readSoundSpy(p);
      const later = await turnOf();
      const text = await bodyText(p);
      await t.shot('listening-playing');
      t.note(`Sound after 15 s: ${JSON.stringify(spy)}; turn ${firstTurn} -> ${later}`);
      if (/No English voice found|can't speak|cannot speak/i.test(text)) t.fail(`Listening shows the no-voice fallback: ${text.match(/No English voice found[^.]*\.?|[^.]*speak[^.]*\./i)?.[0]}`);
      if (!(spy.start > 0 || spy.mediaPlaying > 0)) t.fail('No speech or audio started within 15 s of pressing Start listening');
      if (spy.error?.length) t.fail(`Speech errors: ${spy.error.slice(0, 5).join(', ')}`);
      if (!(spy.end > 0 || spy.mediaTime > 1 || later > firstTurn)) t.fail('Playback did not move on (no utterance finished, no audio time advanced, turn counter unchanged)');
      if (await has(p, /^Pause$/)) await tap(p, /^Pause$/);
      await answerQuestionSet(t, 'listening');
      await finishSet(t, /^Submit$/);
      await settle(p, 1200);
      const result = await bodyText(p);
      await t.shot('listening-result');
      if (!/\d+\/10/.test(result)) t.fail('Listening result shows no score out of 10');
      if (!/Correct answer|Incorrect|Correct/i.test(result)) t.fail('Listening result does not mark the answers');
    },
  },
  {
    id: 'reading',
    title: 'Reading item end to end with answers marked',
    timeout: 200000,
    async run(t) {
      const p = t.page;
      await go(p, '/reading/ac-t01-p1');
      await tapText(p, 'Relaxed');
      await tap(p, /Start reading/, { wait: 1200 });
      await t.shot('reading-passage');
      await answerQuestionSet(t, 'reading');
      await t.shot('reading-answered');
      await finishSet(t, /^Submit$/);
      await settle(p, 1200);
      const result = await bodyText(p);
      await t.shot('reading-result');
      if (!/\d+\/13/.test(result)) t.fail('Reading result shows no score out of 13');
      if (!/Correct answer|Incorrect|Correct/i.test(result)) t.fail('Reading result does not mark the answers');
    },
  },
  {
    id: 'writing',
    title: 'Writing Task 2 with the offline feedback',
    async run(t) {
      const p = t.page;
      await go(p, '/writing/task2/t2-education-1');
      await tap(p, /Start writing/);
      const box = await visible(p.locator('textarea'));
      if (!box) throw new Error('No answer box');
      await box.fill(ESSAY);
      await sleep(500);
      await t.shot('writing-typed');
      const words = (await bodyText(p)).match(/(\d+) words?/);
      t.note(`Word counter: ${words?.[0] ?? 'not shown'}`);
      await tap(p, /Finish and check/, { wait: 1500 });
      const text = await bodyText(p);
      await t.shot('writing-feedback');
      await p.screenshot({ path: t.d.file('writing-feedback-full').full, fullPage: true }).catch(() => undefined);
      if (!/Instant checks|feedback|checks/i.test(text)) t.fail('No offline feedback after "Finish and check"');
      if (!/2[5-9]\d words|3\d\d words/.test(text)) t.fail('Feedback does not show the word count of the essay');
      await fillVisible(p);
      const next = await visible(p.getByRole('button', { name: /^Next/ }), { enabled: true });
      if (next) {
        await press(next);
        await sleep(600);
        await t.shot('writing-self-mark');
      }
    },
  },
  {
    id: 'speaking',
    title: 'Speaking Part 1: prompts, recorder start and stop, silence handled',
    timeout: 200000,
    async run(t) {
      const p = t.page;
      await go(p, '/speaking/part1/p1-work');
      await installSoundSpy(p);
      await t.shot('speaking-question');
      const text = await bodyText(p);
      if (!/What kind of work do you do\?/.test(text)) t.fail('Speaking Part 1 does not show its first question');
      await sleep(4000);
      const spy = await readSoundSpy(p);
      t.note(`Examiner voice: ${JSON.stringify(spy)}`);
      if (t.d.android && !(spy.start > 0 || spy.mediaPlaying > 0)) {
        if (await has(p, /Hear it again/)) {
          await tap(p, /Hear it again/);
          await sleep(5000);
        }
        const spy2 = await readSoundSpy(p);
        if (!(spy2.start > 0 || spy2.mediaPlaying > 0)) t.fail('The examiner did not read the question aloud (no speech started)');
      }
      // The WebView's own recorder, with nothing of the app's around it: tells an emulator without microphone sound
      // apart from an app problem when the take cannot be played back.
      const probe = await p
        .evaluate(async () => {
          const out = { bytes: 0, chunks: 0, mime: '', error: '' };
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
            const mimeType = types.find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || '';
            const rec = new MediaRecorder(stream, mimeType ? { mimeType } : {});
            out.mime = rec.mimeType || mimeType;
            rec.ondataavailable = (e) => { if (e.data && e.data.size) { out.chunks += 1; out.bytes += e.data.size; } };
            await new Promise((resolve) => { rec.onstop = resolve; rec.start(500); setTimeout(() => rec.stop(), 3000); });
            stream.getTracks().forEach((tr) => tr.stop());
          } catch (e) {
            out.error = String(e);
          }
          return out;
        }, undefined, { timeout: 20000 })
        .catch((e) => ({ bytes: 0, chunks: 0, mime: '', error: `probe failed: ${e.message}` }));
      t.note(`WebView recorder on its own (3 s): ${JSON.stringify(probe)}`);
      // One take: record about 6 s, stop, and return the screen text after stopping.
      const takeOnce = async (label) => {
        await tap(p, /Start recording/, { wait: 1500 });
        await t.shot(`speaking-recording-${label}`);
        const during = await bodyText(p);
        t.note(`While recording (${label}): ${during.match(/\d:\d\d[^|]{0,80}/)?.[0] ?? ''}`);
        if (/microphone (is )?(blocked|not allowed|denied)|permission/i.test(during)) t.fail(`Recording (${label}) was refused: microphone permission problem`);
        if (/No microphone found/i.test(during)) t.fail(`The app says "No microphone found" when recording starts (${label})`);
        await sleep(6000);
        const stop = await visible(p.getByRole('button', { name: /Stop|I have finished|Finish/i }), { enabled: true });
        if (stop) {
          await press(stop);
          await sleep(3500);
        } else t.fail(`No Stop button while recording (${label})`);
        const after = await bodyText(p);
        await t.shot(`speaking-after-${label}`);
        const at = Math.max(0, after.indexOf('Your take'));
        t.note(`After stopping (${label}): ${after.slice(at, at + 300)}`);
        if (ERROR_BOUNDARY.test(after)) t.fail(`Error screen after recording (${label})`);
        if (/This browser/i.test(after)) t.fail(`The take screen says "This browser" (${label}): ${after.match(/[^.]*This browser[^.]*\./i)?.[0]}`);
        return after;
      };
      const capture = p.getByRole('radiogroup', { name: /How to take your answer/ });
      const hasChoice = (await capture.count().catch(() => 0)) > 0;
      t.note(`Choice under the microphone: ${hasChoice ? 'shown' : 'not shown'} (sound card: ${process.env.AUDIO_MODE === 'pulse' ? 'PulseAudio' : 'none, -no-audio'})`);
      if (t.d.android && !hasChoice) t.fail('No "Record to play back" / "Write my words" choice under the microphone');
      if (!t.d.android && probe.error) t.note(`No microphone in this browser (${probe.error}): recording not tried`);
      else if (await has(p, /Start recording/)) {
        // Default: "Record to play back". The take must have an audio player that plays and advances.
        if (hasChoice) {
          const audioOpt = capture.getByRole('radio', { name: 'Record to play back' });
          if ((await audioOpt.getAttribute('aria-checked').catch(() => null)) !== 'true') t.fail('"Record to play back" is not the default choice');
        }
        const after = await takeOnce('record');
        if (/cannot play the take back|no recording to play back|nothing to play back/i.test(after)) {
          t.fail(`With "Record to play back" the take has no audio to play (the WebView's own recorder got ${probe.bytes} bytes)`);
        }
        const player = p.getByLabel('Play your recording');
        if (await player.count().catch(() => 0)) {
          const played = await player
            .first()
            .evaluate(async (a) => {
              const out = { src: (a.currentSrc || a.src || '').slice(0, 30), error: '', time: 0, duration: a.duration };
              try {
                await a.play();
              } catch (e) {
                out.error = `${e.name}: ${e.message}`;
              }
              await new Promise((r) => setTimeout(r, 2500));
              out.time = a.currentTime;
              out.ended = a.ended;
              out.mediaError = a.error ? a.error.code : null;
              a.pause();
              return out;
            }, undefined, { timeout: 20000 })
            .catch((e) => ({ error: `evaluate failed: ${e.message.split('\n')[0]}`, time: 0 }));
          t.note(`Take playback: ${JSON.stringify(played)}`);
          if (!(played.time > 0 || played.ended)) t.fail(`The take's audio player did not advance (${JSON.stringify(played)})`);
          if (/Listen back/.test(after)) t.note('Take screen says "Listen back" with a player: as expected');
        } else t.fail('The take has no "Play your recording" audio player');

        // "Write my words": the copy must say the words were written down and there is nothing to play.
        if (hasChoice) {
          await go(p, '/speaking');
          await go(p, '/speaking/part1/p1-work');
          const cap2 = p.getByRole('radiogroup', { name: /How to take your answer/ });
          const words = cap2.getByRole('radio', { name: 'Write my words' });
          if (await words.count().catch(() => 0)) {
            await press(words.first(), 800);
            const note = await bodyText(p);
            t.note(`"Write my words" note: ${note.match(/On this phone, Speaking writes[^.]*\.[^.]*\./)?.[0] ?? '(not shown)'}`);
            const afterWords = await takeOnce('words');
            if (/Listen back/.test(afterWords)) t.fail('With "Write my words" the take screen still says "Listen back"');
            if (await p.getByLabel('Play your recording').count().catch(() => 0)) t.fail('With "Write my words" the take still shows an audio player');
            const copy = afterWords.match(/Your words were written down instead of recorded[^.]*\.|There is no recording to play back[^.]*\./)?.[0];
            t.note(`"Write my words" take copy: ${copy ?? '(none)'}`);
            if (!copy) t.fail('With "Write my words" the take screen does not say there is nothing to play back');
            else if (!/written down/.test(copy)) t.note('No words were recognised on the emulator (no speech), so the take shows the no-recording copy rather than the written-down copy');
            // Leave the default choice for later checks.
            await go(p, '/speaking');
            await go(p, '/speaking/part1/p1-work');
            const back = p.getByRole('radiogroup', { name: /How to take your answer/ }).getByRole('radio', { name: 'Record to play back' });
            if (await back.count().catch(() => 0)) await press(back.first(), 500);
          } else t.fail('No "Write my words" option');
        }
      } else t.fail('No "Start recording" button');
      // The no-microphone route.
      await go(p, '/speaking');
      await go(p, '/speaking/part1/p1-work');
      if (await has(p, /Practise without recording/)) {
        await tap(p, /Practise without recording/);
        await tap(p, /Start speaking/, { wait: 2500 });
        await tap(p, /I have finished/, { wait: 1500 });
        await t.shot('speaking-without-recording');
      }
    },
  },
  {
    id: 'mock-test',
    title: 'Mock test: full test start with audio, then Reading and Writing sections submitted',
    timeout: 480000,
    async run(t) {
      const p = t.page;
      await go(p, '/mock');
      await t.shot('mock-hub');
      await go(p, '/mock/academic-1');
      await installSoundSpy(p);
      await tap(p, /Start Listening/, { wait: 1500 });
      await t.shot('mock-listening-preview');
      await tap(p, /I'm ready/, { wait: 1000 });
      await sleep(12000);
      const spy = await readSoundSpy(p);
      t.note(`Mock listening sound: ${JSON.stringify(spy)}`);
      await t.shot('mock-listening-playing');
      if (t.d.android && !(spy.start > 0 || spy.mediaPlaying > 0)) t.fail('Mock Listening recording did not start any speech or audio');
      if (/No English voice found/i.test(await bodyText(p))) t.fail('Mock Listening shows "No English voice found"');
      await fillVisible(p);
      await tap(p, /Leave the test/);
      const leave = await dialogButton(p, /^Leave$/);
      if (leave) await press(leave);
      else t.fail('No "Leave" button in the leave-the-test question');
      await settle(p);
      await t.shot('mock-left');

      // Reading only: three passages, then Finish Reading.
      await go(p, '/mock/academic-1?scope=reading');
      await startSection(t, 'Reading');
      for (let part = 1; part <= 3; part += 1) {
        // The passage switcher: "Passage 2" on wide screens, just "2" on phones (inside the "Passages" group).
        const group = p.getByRole('radiogroup', { name: /Passages|Sections/ });
        const tab = (await visible(group.getByRole('radio', { name: new RegExp(`^(Passage |Section )?${part}$`) }))) ?? (await visible(p.getByRole('radio', { name: new RegExp(`^(Passage|Section|Part) ${part}$`) })));
        if (tab) {
          await press(tab);
          await sleep(600);
        } else if (part > 1) t.fail(`No switch to passage ${part} in the mock Reading section`);
        await answerQuestionSet(t, `mock reading part ${part}`);
      }
      await t.shot('mock-reading-answered');
      await finishSet(t, /Finish Reading|Submit|Finish/);
      await finishSet(t, /Finish Reading/).catch(() => undefined);
      await settle(p, 1500);
      for (let i = 0; i < 6 && !/mock\/result/.test(await p.evaluate(() => location.hash)); i += 1) {
        await fillVisible(p);
        const b = await visible(p.getByRole('button', { name: /^(See (my )?(result|band)s?|Continue|Next|Finish|Done|Save)/i }), { enabled: true });
        if (!b) break;
        await press(b);
        await settle(p, 800);
      }
      const r = await bodyText(p);
      await t.shot('mock-reading-result');
      if (!/mock\/result/.test(await p.evaluate(() => location.hash))) t.fail(`Reading section did not reach the result screen (${r.slice(0, 200)})`);
      if (!/Band|band/.test(r)) t.fail('Mock result shows no band');

      // Writing only: both tasks, then mark yourself.
      await go(p, '/mock/academic-1?scope=writing');
      await startSection(t, 'Writing');
      for (let task = 1; task <= 2; task += 1) {
        const tab = await visible(p.getByRole('radio', { name: new RegExp(`Task ${task}`) }));
        if (tab) {
          await press(tab);
          await sleep(500);
        }
        const box = await visible(p.locator('textarea'));
        if (box && !(await box.inputValue())) await box.fill(ESSAY);
      }
      await t.shot('mock-writing');
      await finishSet(t, /Finish Writing|Finish/);
      for (let i = 0; i < 10 && !/mock\/result/.test(await p.evaluate(() => location.hash)); i += 1) {
        await fillVisible(p);
        await sleep(300);
        const b = await visible(p.getByRole('button', { name: /^(See (my )?(result|band)s?|Continue|Next|Finish|Done|Save)/i }), { enabled: true });
        if (!b) break;
        await press(b);
        await settle(p, 800);
      }
      await t.shot('mock-writing-result');
      if (!/mock\/result/.test(await p.evaluate(() => location.hash))) t.fail(`Writing section did not reach the result screen (${(await bodyText(p)).slice(0, 200)})`);
    },
  },
  {
    id: 'progress',
    title: 'Progress tabs and a mistake drill',
    timeout: 240000,
    async run(t) {
      const p = t.page;
      await go(p, '/progress');
      for (const tab of ['Overview', 'Skills', 'History', 'Mistakes', 'Achievements']) {
        const el = await visible(p.getByRole('tab', { name: new RegExp(`^${tab}`) }));
        if (!el) {
          t.fail(`Progress has no ${tab} tab`);
          continue;
        }
        await press(el);
        await settle(p, 600);
        await t.shot(`progress-${tab}`);
        await assertScreen(t, `progress ${tab}`);
      }
      await go(p, '/progress?tab=mistakes');
      let drill = await visible(p.locator('a[href*="/progress/drill/"]'));
      if (!drill) {
        // This group has no wrong answers yet (another check failed early): make some in a reading item first.
        t.note('No mistakes logged yet: answering a reading item (mostly wrong) first');
        await go(p, '/reading/ac-t01-p2');
        await tapText(p, 'Relaxed');
        await tap(p, /Start reading/, { wait: 1200 });
        await answerQuestionSet(t, 'progress reading');
        await finishSet(t, /^Submit$/);
        await settle(p, 1200);
        await go(p, '/progress?tab=mistakes');
        drill = await visible(p.locator('a[href*="/progress/drill/"]'));
      }
      if (!drill) {
        t.fail(`No mistake drill offered after wrong answers in Listening and Reading (${(await bodyText(p)).slice(0, 200)})`);
        return;
      }
      // Some drills need the full passage ("These mistakes need the full set"); find one that can start here.
      const hrefs = await p.locator('a[href*="/progress/drill/"]').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('href')))]);
      let start = null;
      for (const href of hrefs.slice(0, 6)) {
        await go(p, href.replace(/^#/, ''));
        start = await visible(p.getByRole('button', { name: /^Start the drill/ }), { enabled: true });
        if (start) break;
        t.note(`${href}: ${(await bodyText(p)).match(/These mistakes need the full set|Nothing left to drill here/)?.[0] ?? 'no Start button'}`);
      }
      await t.shot('mistake-drill');
      if (!start) {
        t.note('No drill could start here (all mistakes need the full set); the drill screen itself was checked');
        await assertScreen(t, 'mistake drill');
        return;
      }
      await press(start, 1200);
      const DRILL_END = /Practise again|Every mistake cleared|Nicely done|Good practice|Still open|Back to the mistake log/;
      const log = await exerciseLoop(p, { stop: DRILL_END, max: 100 });
      t.note(`Drill: ${log.join(', ')}`);
      await t.shot('mistake-drill-end');
      if (!DRILL_END.test(await bodyText(p))) t.fail('The mistake drill did not reach its result screen');
      await assertScreen(t, 'mistake drill');
    },
  },
  {
    id: 'learn',
    title: "Learn tab and each card's destination",
    timeout: 360000,
    async run(t) {
      const p = t.page;
      await go(p, '/learn');
      await t.shot('learn');
      const hrefs = await p.evaluate(() => [...new Set([...document.querySelectorAll('main a[href^="#/"]')].map((a) => a.getAttribute('href')))]);
      t.note(`${hrefs.length} destinations on Learn`);
      if (hrefs.length < 10) t.fail(`Learn shows only ${hrefs.length} links`);
      for (const href of hrefs) {
        await go(p, href.slice(1));
        await t.shot(`learn-to-${href.slice(2)}`);
        const text = await bodyText(p);
        if (!text) t.fail(`${href}: blank`);
        else if (ERROR_BOUNDARY.test(text)) t.fail(`${href}: error screen`);
        else if (NOT_FOUND.test(text)) t.fail(`${href}: not found`);
      }
    },
  },
  {
    id: 'vocabulary',
    title: 'Vocabulary flashcards: learn a few words, then review',
    timeout: 200000,
    async run(t) {
      const p = t.page;
      await go(p, '/vocabulary/learn/academic-01');
      await t.shot('flashcard-front');
      let rated = 0;
      for (let i = 0; i < 6; i += 1) {
        const show = await visible(p.getByRole('button', { name: /Show the answer/ }), { enabled: true });
        if (show) {
          await press(show);
          await sleep(500);
          if (i === 0) await t.shot('flashcard-back');
        }
        const rate = await visible(p.getByRole('button', { name: /^(Good|Got it|I knew it|Easy|Know it)/i }), { enabled: true });
        if (!rate) break;
        await press(rate);
        await sleep(500);
        rated += 1;
      }
      t.note(`Rated ${rated} cards`);
      if (rated === 0) t.fail(`Could not rate a flashcard (${(await bodyText(p)).slice(0, 300)})`);
      await go(p, '/vocabulary/review');
      await t.shot('vocab-review');
      await assertScreen(t, 'review');
      await go(p, '/vocabulary');
      await t.shot('vocab-hub');
    },
  },
  {
    id: 'grammar',
    title: 'Grammar lesson and its practice',
    timeout: 330000,
    async run(t) {
      const p = t.page;
      // The shortest lesson's practice, so a slow emulator still reaches the score in time.
      const lesson = [...manifest().grammar].sort((a, b) => (a.exercises ?? 99) - (b.exercises ?? 99))[0];
      const id = lesson.id;
      t.note(`Lesson: ${lesson.title} (${lesson.exercises} exercises)`);
      await go(p, `/grammar/${id}`);
      await t.shot('grammar-lesson');
      await tap(p, /^Practise/);
      const log = await exerciseLoop(p, { stop: /Practise again|Lesson complete|Practice complete/i, max: 120 });
      t.note(`Practice: ${log.length} steps, ended with ${log.slice(-3).join(', ')}`);
      await t.shot('grammar-end');
      if (!log.includes('stop')) t.fail(`Grammar practice did not reach a score (${(await bodyText(p)).slice(0, 200)})`);
    },
  },
  {
    id: 'word-game',
    title: 'Word games: the daily challenge and Word Match',
    timeout: 200000,
    async run(t) {
      const p = t.page;
      await go(p, '/games');
      await t.shot('games');
      await go(p, '/games/daily-challenge');
      if (await has(p, /^Start|Play|Begin/)) await tap(p, /^(Start|Play|Begin)/);
      const log = await exerciseLoop(p, { stop: /Play again|You scored|Challenge complete|Come back tomorrow/i, max: 40 });
      t.note(`Daily challenge: ${log.join(', ')}`);
      await t.shot('daily-challenge-end');
      if (!log.includes('stop')) t.fail('The daily challenge did not reach a score');
      await go(p, '/games/word-match');
      await tap(p, /^Start$/, { wait: 1000 });
      const skip = await visible(p.getByText(/^Tap to skip$/));
      if (skip) await skip.click({ timeout: 3000 }).catch(() => undefined);
      await sleep(3000);
      const cards = p.locator('main button:not([disabled])');
      const n = await cards.count();
      for (let i = 0; i < Math.min(n, 6); i += 1) await cards.nth(i).click({ timeout: 3000 }).catch(() => undefined);
      await sleep(800);
      await t.shot('word-match');
      await assertScreen(t, 'word match');
    },
  },
  {
    id: 'tools',
    title: 'Tools: band calculator and requirements finder',
    async run(t) {
      const p = t.page;
      await go(p, '/tools/band-calculator');
      const before = await bodyText(p);
      for (const skill of ['Listening', 'Reading', 'Writing', 'Speaking']) {
        for (let i = 0; i < 3; i += 1) await tap(p, new RegExp(`^Raise ${skill}`), { wait: 150 }).catch(() => undefined);
      }
      await sleep(500);
      const after = await bodyText(p);
      await t.shot('band-calculator');
      if (before === after) t.fail('Band calculator did not change when the scores were raised');
      t.note(`Calculator shows: ${(after.match(/Overall[^|]{0,60}/i) ?? [''])[0]}`);
      await go(p, '/tools/requirements');
      const all = await bodyText(p);
      const search = await visible(p.getByRole('textbox', { name: /Search/ }).or(p.getByPlaceholder(/Search/)));
      if (!search) t.fail('Requirements finder has no search box');
      else {
        await search.fill('nurse');
        await sleep(800);
        const found = await bodyText(p);
        await t.shot('requirements-nurse');
        if (found === all) t.fail('Searching the requirements changed nothing');
        if (!/nurs|NMC/i.test(found)) t.fail('Searching for "nurse" found no nursing requirement');
      }
    },
  },

  {
    id: 'restart',
    title: 'Restarting the app keeps progress',
    timeout: 180000,
    async run(t) {
      const p0 = t.page;
      await go(p0, '/');
      const xp = async (p) => p.evaluate(() => document.querySelector('a[aria-label*="XP"]')?.getAttribute('aria-label') ?? '');
      const before = { xp: await xp(p0), keys: await p0.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('c9.')).sort()) };
      await t.d.restart();
      const p = t.page;
      await settle(p, 1500);
      const hash = await p.evaluate(() => location.hash);
      const after = { xp: await xp(p), keys: await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('c9.')).sort()) };
      await t.shot('after-restart');
      t.note(`Before: ${before.xp}; after: ${after.xp}; hash after restart ${hash}`);
      if (hash.startsWith('#/welcome')) t.fail('After a restart the app went back to the welcome screen');
      if (!/Tester/.test(await bodyText(p))) t.fail('After a restart the home screen no longer greets "Tester"');
      if (before.xp !== after.xp) t.fail(`XP changed across a restart: "${before.xp}" became "${after.xp}"`);
      const lost = before.keys.filter((k) => !after.keys.includes(k));
      if (lost.length) t.fail(`Saved data lost on restart: ${lost.join(', ')}`);
    },
  },
  {
    id: 'back-button',
    title: 'Android back button: previous screens, then Home, then minimised; closes a sheet; asks before leaving a practice',
    only: 'android',
    timeout: 180000,
    async run(t) {
      let p = t.page;
      await go(p, '/');
      await go(p, '/listening');
      await go(p, '/listening/ls-t01-p2');
      // The WebView can still answer for a moment after the activity has finished, so ask Android what is in front.
      const front = () => sh('dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity"');
      const back = async () => {
        sh('input keyevent KEYCODE_BACK');
        await sleep(2500);
        const top = front();
        if (!top.includes(PKG)) return `(app not in front: ${top.replace(/\s+/g, ' ').trim().slice(0, 120)})`;
        return t.page.evaluate(() => location.hash).catch(() => '(page gone)');
      };
      const relaunch = async () => {
        await t.d.restart();
        p = t.page;
      };
      const h1 = await back();
      await t.screen('after-back-1');
      const h2 = h1.startsWith('#') ? await back() : '(not tried)';
      if (h2.startsWith('#')) await t.screen('after-back-2');
      const pidBefore = appPid();
      const h3 = h2.startsWith('#') ? await back() : '(not tried)';
      t.note(`Back from #/listening/ls-t01-p2 -> ${h1}; again -> ${h2}; again -> ${h3}`);
      if (h1 !== '#/listening') t.fail(`Back from a listening item went to ${h1}, expected #/listening`);
      else if (h2 !== '#/' && h2 !== '#') t.fail(`Back from Listening went to ${h2}, expected Home`);
      else {
        // Back on Home: the app goes to the background (minimised), still running and not crashed.
        const pidAfter = appPid();
        await t.screen('after-back-on-home');
        const crash = adb(['logcat', '-d', '-b', 'crash']);
        t.note(`Back on Home: ${h3}; app process ${pidBefore} -> ${pidAfter || 'none'}`);
        if (crash.includes(`Process: ${PKG}`)) t.fail('The app crashed after the back button');
        else if (!h3.startsWith('(app not in front')) t.fail(`Back on Home did not minimise the app (still showing ${h3})`);
        else if (!pidAfter) t.fail('Back on Home ended the app instead of minimising it');
      }
      await relaunch();

      // Back with the Practise sheet open closes the sheet and stays on Home.
      await go(p, '/');
      await tap(p, /^Practise$/);
      await sleep(800);
      // The sheet is a dialog (Home itself also has skill links, so links alone cannot tell).
      const sheetOpen = async () => Boolean(await visible(p.getByRole('dialog')));
      const sheetBefore = await sheetOpen();
      const h4 = await back();
      const sheetAfter = h4.startsWith('#') ? await sheetOpen() : false;
      t.note(`Back with the Practise sheet ${sheetBefore ? 'open' : 'not found'} -> ${h4}, sheet ${sheetAfter ? 'still open' : 'closed'}`);
      await t.shot('after-back-sheet');
      if (!h4.startsWith('#')) {
        t.fail(`Back with the Practise sheet open left the app ${h4}`);
        await relaunch();
      } else {
        if (h4 !== '#/' && h4 !== '#') t.fail(`Back with the Practise sheet open left Home (${h4})`);
        if (sheetBefore && sheetAfter) t.fail('Back with the Practise sheet open did not close the sheet');
      }

      // Back in a practice with an answer given asks "Leave this practice?".
      const id = manifest().grammar[0].id;
      await go(p, `/grammar/${id}`);
      await tap(p, /^Practise/);
      // Wait for the first question, answer it and check it, so the practice has an answer to lose.
      let ready = null;
      for (let i = 0; i < 20 && !ready; i += 1) {
        ready = await visible(p.getByRole('button', { name: /^Skip$/ }));
        if (!ready) await sleep(1000);
      }
      await fillVisible(p);
      await answerPickers(p, 4);
      await answerMatchPairs(p);
      const steps = [];
      const check = await visible(p.getByRole('button', { name: /^Check/ }), { enabled: true });
      if (check) {
        await press(check, 1500);
        steps.push('Check');
      }
      const marked = Boolean(await visible(p.getByRole('button', { name: /^(Continue|Next|See results)/ }), { enabled: true }));
      steps.push(marked ? 'answer marked' : 'no feedback seen');
      await t.shot('practice-answered');
      const h5 = await back();
      await sleep(500);
      const asked = h5.startsWith('#') && (await has(p, /^Keep going$/));
      await t.shot('after-back-in-practice');
      t.note(`Back in a grammar practice after ${steps.join(', ')} -> ${h5}, "Leave this practice?" ${asked ? 'shown' : 'not shown'}`);
      if (!h5.startsWith('#')) {
        t.fail(`Back in a practice with an answer given left the app ${h5}`);
        await relaunch();
      } else if (!asked || !/Leave this practice\?/.test(await bodyText(p))) t.fail(`Back in a practice with an answer given did not ask "Leave this practice?" (now on ${h5})`);
      else {
        await tap(p, /^Keep going$/);
        const h6 = await t.page.evaluate(() => location.hash);
        if (h6 !== h5) t.fail(`"Keep going" did not stay in the practice (${h6})`);
      }
    },
  },
  {
    id: 'dark-mode',
    title: 'Dark mode: the Dark theme and the phone dark setting',
    timeout: 150000,
    async run(t) {
      let p = t.page;
      const theme = () => t.page.evaluate(() => ({ cls: document.documentElement.className, data: document.documentElement.dataset.theme ?? '', bg: getComputedStyle(document.body).backgroundColor, scheme: matchMedia('(prefers-color-scheme: dark)').matches }));
      const isDark = (th) => /dark/.test(th.cls) || th.data === 'dark' || (() => { const m = th.bg.match(/\d+/g); return m ? (Number(m[0]) + Number(m[1]) + Number(m[2])) / 3 < 90 : false; })();
      await go(p, '/settings?section=appearance');
      await chooseTheme(p, 'dark');
      const dark = await theme();
      await go(p, '/');
      await t.shot('dark-home');
      await go(p, '/reading/ac-t01-p1');
      await t.shot('dark-reading');
      t.note(`Dark theme: ${JSON.stringify(dark)}`);
      if (!isDark(dark)) t.fail('Choosing Dark did not make the app dark');
      // Auto follows the phone.
      await go(p, '/settings?section=appearance');
      await chooseTheme(p, 'system');
      if (t.d.android) {
        sh('cmd uimode night yes');
        await sleep(2500);
        p = t.page;
        await settle(p);
        const auto = await theme();
        await t.shot('auto-with-phone-dark');
        t.note(`Auto with the phone in dark mode: ${JSON.stringify(auto)}`);
        if (!isDark(auto)) {
          // Does it follow after the app is opened again, or never?
          await t.d.restart();
          p = t.page;
          await settle(p);
          const again = await theme();
          await t.shot('auto-with-phone-dark-after-restart');
          t.note(`Auto with the phone in dark mode, after reopening the app: ${JSON.stringify(again)}`);
          t.fail(isDark(again)
            ? 'Theme "Auto" does not follow the phone switching to dark mode while the app is open (it does after reopening the app)'
            : `Theme "Auto" stays light while the phone is in dark mode, even after reopening the app (the WebView reports prefers-color-scheme: ${again.scheme ? 'dark' : 'light'})`);
        }
        sh('cmd uimode night no');
        await sleep(2000);
      }
      await go(t.page, '/settings?section=appearance');
      await chooseTheme(t.page, 'light');
    },
  },
  {
    id: 'reminders',
    title: 'Reminders: turned on, alarms scheduled with Android',
    only: 'android',
    timeout: 150000,
    async run(t) {
      const p = t.page;
      sh(`pm grant ${PKG} android.permission.POST_NOTIFICATIONS`);
      // Baseline: what Android already holds for the app before any reminder is turned on.
      const baseline = pendingAlarms();
      t.note(`Pending alarms before reminders were turned on: ${baseline.length}`);
      t.d.facts['Alarms before reminders (dumpsys alarm)'] = alarmDetail() || '(none)';
      await go(p, '/settings?section=reminders');
      await t.shot('reminders-before');
      const target = await switchFor(p, 'Daily reminder');
      if (!target) {
        t.fail(`No Daily reminder switch (${(await bodyText(p)).slice(0, 300)})`);
        return;
      }
      if ((await target.getAttribute('aria-checked')) !== 'true') {
        await press(target, 2500);
      }
      await t.screen('reminders-after-switch-phone');
      await t.shot('reminders-on');
      const checked = await target.getAttribute('aria-checked');
      if (checked !== 'true') t.fail(`Daily reminder switch is still off after tapping it (${(await bodyText(p)).match(/Daily reminder[^|]{0,160}/)?.[0] ?? ''})`);
      // Streak saver as well, so two kinds are scheduled.
      const streak = await switchFor(p, 'Streak saver');
      if (streak && (await streak.getAttribute('aria-checked')) !== 'true') await press(streak, 1500);
      // Scheduling runs in the background after the switch: wait up to 20 s for Android to hold the alarms.
      let count = 0;
      for (let i = 0; i < 20 && count === 0; i += 1) {
        await sleep(1000);
        count = pendingAlarms().length;
      }
      const alarms = sh(`dumpsys alarm | grep -B1 -A4 ${PKG}`);
      const plugin = await p
        .evaluate(async () => {
          const ln = window.Capacitor?.Plugins?.LocalNotifications;
          if (!ln) return 'no LocalNotifications plugin';
          const pending = await ln.getPending();
          return `${pending.notifications.length} pending: ${pending.notifications.slice(0, 4).map((n) => `${n.id} ${n.schedule?.at ?? JSON.stringify(n.schedule?.on ?? '')}`).join('; ')}`;
        }, undefined, { timeout: 15000 })
        .catch((e) => `getPending failed: ${e.message.split('\n')[0]}`);
      t.note(`The plugin's own list: ${plugin}`);
      t.d.facts['dumpsys alarm (app)'] = alarms.slice(0, 4000) || '(nothing)';
      const notif = sh(`dumpsys notification --noredact | grep -A3 ${PKG} | head -40`);
      t.d.facts['dumpsys notification (app)'] = notif.slice(0, 2000) || '(nothing)';
      const perm = sh(`dumpsys package ${PKG} | grep -A1 POST_NOTIFICATIONS`);
      t.note(`Alarm entries for the app: ${count}. Notification permission: ${perm.replace(/\s+/g, ' ').trim()}`);
      if (count === 0) t.fail('No alarm is scheduled for the app after turning on reminders (dumpsys alarm)');
    },
  },
  {
    id: 'backup-share',
    title: 'Backup: "Save or share" opens the Android share sheet',
    timeout: 120000,
    async run(t) {
      const p = t.page;
      await go(p, '/settings?section=data');
      await t.shot('data-section');
      if (!t.d.android) {
        const dl = p.waitForEvent('download', { timeout: 10000 }).catch(() => null);
        await tap(p, /Download backup/);
        if (!(await dl)) t.fail('Download backup started no download');
        return;
      }
      await tap(p, /Save or share backup/, { wait: 3000 });
      let xml = uiDump();
      let chooser = uiFind(xml, /resolver|chooser|intentresolver|Share|Nearby|Copy|Drive|Files/i);
      if (!chooser.length) {
        await sleep(3000);
        xml = uiDump();
        chooser = uiFind(xml, /resolver|chooser|intentresolver|Share|Nearby|Copy|Drive|Files/i);
      }
      const activity = sh('dumpsys activity activities | grep -m3 -E "mResumedActivity|topResumedActivity|ResumedActivity"');
      await t.screen('share-sheet');
      t.note(`Top activity: ${activity.replace(/\s+/g, ' ').trim()}`);
      t.note(`Share sheet nodes: ${chooser.slice(0, 6).map((n) => `${n.pkg}:${n.text || n.desc || n.id}`).join(', ')}`);
      if (!/resolver|chooser|intentresolver/i.test(activity + chooser.map((n) => `${n.pkg} ${n.id}`).join(' '))) t.fail('No Android share sheet appeared after "Save or share backup"');
      const fileShared = sh(`run-as ${PKG} ls -la cache files 2>&1 | head -20`);
      t.note(`App files after sharing: ${fileShared.replace(/\s+/g, ' ').slice(0, 300)}`);
      sh('input keyevent KEYCODE_BACK');
      await sleep(1500);
      await settle(t.page);
      await t.shot('after-share');
      const note = await bodyText(t.page);
      if (/could not|did not work|failed/i.test(note.match(/Back up[^|]{0,300}/)?.[0] ?? '')) t.fail('The app reported that sharing the backup failed');
    },
  },
  {
    id: 'restore',
    title: 'Restore progress from a backup file on the phone',
    timeout: 180000,
    async run(t) {
      const p = t.page;
      await go(p, '/settings?section=data');
      const backup = await p.evaluate(() => {
        const store = (k) => {
          try {
            return JSON.parse(localStorage.getItem(`c9.${k}`) ?? '{}').state ?? {};
          } catch {
            return {};
          }
        };
        const profile = store('profile');
        if (profile.profile) profile.profile.name = 'Restored';
        return JSON.stringify({ app: 'cloud-nine-ielts', version: 1, format: 2, exportedAt: new Date().toISOString(), stores: { profile, progress: store('progress'), game: store('game'), srs: store('srs') }, extras: {} });
      });
      const name = 'c9-check-backup.json';
      let viaPicker = false;
      if (t.d.android) {
        const local = path.join(process.env.RUNNER_TEMP || '/tmp', name);
        fs.writeFileSync(local, backup);
        adb(['push', local, `/sdcard/Download/${name}`]);
        sh(`content call --uri content://media --method scan_volume --arg external_primary`);
        sh(`am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/${name}`);
        await sleep(1500);
        await tap(p, /Choose a backup file/, { wait: 3500 });
        await t.screen('file-picker');
        let xml = uiDump();
        let file = uiFind(xml, /c9-check-backup/);
        if (!file.length) {
          // Open Downloads from the picker's roots.
          const menu = uiFind(xml, /Show roots|Navigate up|More options/i);
          if (menu.length) uiTap(menu[0]);
          await sleep(1500);
          xml = uiDump();
          const dl = uiFind(xml, /^Downloads?$/);
          if (dl.length) uiTap(dl[0]);
          await sleep(2000);
          xml = uiDump();
          file = uiFind(xml, /c9-check-backup/);
        }
        t.note(`Picker: ${sh('dumpsys activity activities | grep -m1 -E "mResumedActivity|topResumedActivity"').replace(/\s+/g, ' ').trim()}; file ${file.length ? 'found' : 'not found'}`);
        if (file.length) {
          uiTap(file[0]);
          viaPicker = true;
          await sleep(2500);
        } else {
          await t.screen('file-picker-no-file');
          t.fail('The phone file picker opened but the backup file in Downloads could not be found in it');
          sh('input keyevent KEYCODE_BACK');
          await sleep(1500);
        }
      }
      if (!viaPicker) {
        // Same app code path, handing the file straight to the page's file input.
        await t.page.locator('input[type=file]').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(backup) });
        await sleep(1500);
        t.note('File handed to the page directly (not through the phone picker)');
      }
      const page = t.page;
      await settle(page);
      await t.shot('restore-confirm');
      const confirm = await waitText(page, /Restore this backup\?/, 15000).catch(() => '');
      if (!confirm) {
        t.fail(`No "Restore this backup?" question after choosing the file (${(await bodyText(page)).match(/(That did not work|could not)[^|]{0,200}/)?.[0] ?? ''})`);
        return;
      }
      await tap(page, /^Restore backup$/, { wait: 1500 });
      await t.shot('restored');
      const text = await bodyText(page);
      await go(page, '/');
      const home = await bodyText(page);
      await t.shot('home-after-restore');
      if (!/Restored/.test(text + home)) t.fail('After restoring, the name from the backup ("Restored") is not shown');
      // Put the name back for the checks that follow.
      await go(page, '/settings?section=profile');
      const field = await visible(page.getByRole('textbox', { name: /first name/i }));
      if (field) {
        await field.fill('Tester');
        await field.press('Tab').catch(() => undefined);
        await sleep(500);
      }
    },
  },
  {
    id: 'offline',
    title: 'Offline (airplane mode): the app still opens and works',
    only: 'android',
    timeout: 240000,
    async run(t) {
      sh('cmd connectivity airplane-mode enable');
      sh('svc wifi disable');
      sh('svc data disable');
      await sleep(3000);
      const net = sh('dumpsys connectivity | grep -m2 -E "Active default network|NetworkAgentInfo"');
      t.note(`Network: ${net.replace(/\s+/g, ' ').trim().slice(0, 200) || 'none active'}`);
      try {
        await t.d.restart();
        const p = t.page;
        await t.shot('offline-home');
        await assertScreen(t, 'offline home');
        for (const route of ['/listening/ls-t02-p1', '/reading/ac-t02-p1', '/vocabulary/learn/academic-02', '/grammar', '/guide/faq', '/mock']) {
          await go(p, route);
          await t.shot(`offline-${route}`);
          const text = await assertScreen(t, `offline ${route}`);
          if (/offline|no connection|could not load|failed to fetch/i.test(text) && /try again|retry/i.test(text)) t.fail(`${route} offline: ${text.slice(0, 160)}`);
        }
        // Speech offline (the phone's own voice should not need the internet).
        await go(p, '/listening/ls-t02-p1');
        await tapText(p, 'Practice');
        await installSoundSpy(p);
        await tap(p, /Start listening/, { wait: 8000 });
        const spy = await readSoundSpy(p);
        t.note(`Offline listening sound: ${JSON.stringify(spy)}`);
        await t.shot('offline-listening');
        if (!(spy.start > 0 || spy.mediaPlaying > 0)) t.fail('Listening played no sound while offline');
        if (await has(p, /^Pause$/)) await tap(p, /^Pause$/);
      } finally {
        sh('cmd connectivity airplane-mode disable');
        sh('svc wifi enable');
        sh('svc data enable');
        await sleep(3000);
      }
    },
  },
  {
    id: 'all-routes',
    title: 'Every route in the router draws without an error',
    timeout: 900000,
    strictConsole: false,
    async run(t) {
      const p = t.page;
      const list = allRoutes();
      t.note(`${list.length} routes`);
      for (const route of list) {
        const errorsBefore = t.d.current.pageErrors.length;
        await go(p, route, 900);
        const mainLength = () => p.evaluate(() => (document.querySelector('main')?.innerText ?? document.body.innerText).trim().length).catch(() => 0);
        // A slow phone can still be showing the loading placeholder: give it up to 15 s before judging.
        let main = await mainLength();
        for (let i = 0; i < 15 && main < 20; i += 1) {
          await sleep(1000);
          main = await mainLength();
        }
        await t.shot(`route-${route}`);
        const text = await bodyText(p);
        if (!text || main < 20) t.fail(`${route}: blank or nearly blank screen`);
        // /kit is the design gallery: it shows error and not-found states as specimens, so only real errors count there.
        else if (route !== '/kit' && ERROR_BOUNDARY.test(text)) t.fail(`${route}: error screen (${text.match(ERROR_BOUNDARY)?.[0]})`);
        else if (route !== '/this-route-does-not-exist' && /Coming soon/.test(text) && /being built/.test(text)) t.fail(`${route}: placeholder screen`);
        else if (route !== '/kit' && !/does-not-exist/.test(route) && NOT_FOUND.test(text)) t.fail(`${route}: not found screen`);
        if (t.d.current.pageErrors.length > errorsBefore) t.fail(`${route}: uncaught error ${t.d.current.pageErrors.at(-1)}`);
      }
    },
  },
  {
    id: 'reset',
    title: 'Reset all progress returns the app to first launch',
    timeout: 180000,
    async run(t) {
      const p = t.page;
      await go(p, '/settings?section=data');
      await tap(p, /Reset all progress/);
      await sleep(500);
      const input = await visible(p.getByRole('textbox', { name: /Type/ }));
      if (!input) throw new Error('No confirmation box in the reset dialog');
      await input.fill('RESET');
      await t.shot('reset-confirm');
      await tap(p, /Reset everything/, { wait: 1500 });
      await settle(p);
      await t.shot('after-reset');
      const hash = await p.evaluate(() => location.hash);
      if (!hash.startsWith('#/welcome')) t.fail(`After reset the app shows ${hash}, not the welcome screen`);
      await t.d.restart();
      const after = await bodyText(t.page);
      await t.shot('after-reset-restart');
      const left = await t.page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('c9.')));
      t.note(`Saved entries after reset and restart: ${left.join(', ') || 'none'}`);
      if (!/Welcome to Cloud Nine|Let's begin/.test(after)) t.fail('After reset and a restart the app is not on the first-launch welcome screen');
      const profile = await t.page.evaluate(() => localStorage.getItem('c9.profile'));
      if (profile && /"onboarded":true/.test(profile)) t.fail('The profile is still marked onboarded after reset');
      if (t.d.android) {
        // Only pending alarms count: dumpsys also keeps past statistics that name the app.
        const pending = pendingAlarms();
        t.note(`Pending alarms after reset: ${pending.length}${pending.length ? ` (${pending.slice(0, 3).join(' / ')})` : ''}`);
        t.d.facts['Alarms after reset (dumpsys alarm)'] = alarmDetail() || '(none)';
        // Everything else dumpsys alarm says about the app (statistics, wakeup history), for comparison.
        t.d.facts['All dumpsys alarm lines naming the app after reset'] = sh(`dumpsys alarm | grep ${PKG} | head -40`).trim() || '(none)';
        if (pending.length) t.fail(`${pending.length} alarms are still scheduled after reset`);
      }
    },
  },
  {
    id: 'release-apk',
    title: 'Release APK: clean install, launch, no crash',
    only: 'android',
    needsRelease: true,
    timeout: 240000,
    async run(t) {
      const apk = t.d.releaseApk;
      if (!fs.existsSync(apk)) throw new Error(`Release APK not found at ${apk}`);
      adb(['uninstall', PKG]);
      adb(['logcat', '-c']);
      const install = adb(['install', apk], { timeout: 180000 });
      t.note(`Install: ${install.trim().split('\n').pop()}`);
      if (!/Success/.test(install)) {
        t.fail(`Release APK did not install: ${install.slice(0, 300)}`);
        return;
      }
      t.d.facts['Release APK package'] = sh(`dumpsys package ${PKG} | grep -E "versionName|versionCode|flags=" | head -4`);
      sh(`am start -W -n ${PKG}/.MainActivity`, { timeout: 90000 });
      await sleep(20000);
      // The Play Store image may update Google Play services in the background, which kills apps that use its font
      // provider (the WebView does). That is the emulator, not the app: open it once more and say so.
      if (!sh('dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity"').includes(PKG)) {
        const killed = adb(['logcat', '-d']).split('\n').find((l) => l.includes(`Killing`) && l.includes(PKG) && /com\.google\.android\.gms/.test(l));
        t.note(`The release app was not in front after 20 s${killed ? `: Android killed it while updating Google Play services (${killed.trim().slice(0, 200)})` : ''}; opening it again`);
        sh(`am start -W -n ${PKG}/.MainActivity`, { timeout: 90000 });
        await sleep(20000);
      }
      const shotName = await t.screen('release-launch');
      const xml = uiDump();
      const welcome = uiFind(xml, /Welcome to Cloud Nine|Let's begin/);
      const top = sh('dumpsys activity activities | grep -m1 -E "mResumedActivity|topResumedActivity"');
      const log = adb(['logcat', '-d']);
      // Only the app's own crash counts: the screen-tree tool (UiAutomation) can fail on its own.
      const crashBuf = adb(['logcat', '-d', '-b', 'crash']);
      const fatal = crashBuf.includes(`Process: ${PKG}`) ? crashBuf.split('\n').filter((l) => /FATAL EXCEPTION|Process: |java\.|ANR in/.test(l)) : log.split('\n').filter((l) => new RegExp(`ANR in ${PKG.replace(/\./g, '\\.')}`).test(l));
      const capLines = log.split('\n').filter((l) => /Capacitor|chromium|Console/.test(l)).slice(0, 40);
      t.d.facts['Release launch log (Capacitor and console lines)'] = capLines.join('\n') || '(none)';
      t.note(`Top activity: ${top.replace(/\s+/g, ' ').trim()}`);
      t.note(`Welcome text in the screen tree: ${welcome.length ? 'yes' : 'no'}`);
      if (fatal.length) t.fail(`Crash in the release build: ${fatal.slice(0, 3).join(' / ')}`);
      if (!top.includes(PKG)) t.fail('The release app is not in the foreground after launch');
      // A release WebView often keeps its page out of the uiautomator tree, so the screenshot decides: a drawn page
      // is a large PNG, a blank or single-colour screen is a small one.
      const shotFile = path.join(t.d.out ?? '', 'shots', shotName ?? '');
      const shotBytes = shotName && fs.existsSync(shotFile) ? fs.statSync(shotFile).size : 0;
      t.note(`Release launch screenshot: ${shotName} (${Math.round(shotBytes / 1024)} KB)`);
      if (!welcome.length) {
        if (shotBytes > 150 * 1024) t.note('The welcome text is not in the screen tree (the release WebView keeps it out), but the screenshot shows a drawn page');
        else t.fail(`The release app shows no welcome screen: not in the screen tree, and the screenshot is nearly empty (${Math.round(shotBytes / 1024)} KB)`);
      }
      if (!/Loading app at|capacitor:\/\/|https:\/\/localhost/i.test(log)) t.note('No Capacitor "Loading app" line in logcat');
    },
  },
];

/** Presses Continue on a welcome step, waiting for it to be enabled (the phone keyboard and slow frames can delay it). */
async function onboardingNext(t, step) {
  const p = t.page;
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur()).catch(() => undefined);
  const before = await welcomeStep(p);
  for (let i = 0; i < 20; i += 1) {
    const b = await visible(p.getByRole('button', { name: /^Continue$/ }), { enabled: true });
    if (b) {
      await press(b, 600);
      // One step on, and only one: on a slow phone a tap can land late, so wait for the step to change.
      if (before) {
        for (let j = 0; j < 15 && (await welcomeStep(p)) === before; j += 1) await sleep(1000);
        await welcomeTo(t, before + 1);
      }
      return;
    }
    if (i === 5) await fillVisible(p);
    await sleep(1000);
  }
  await t.shot(`onboarding-stuck-${step}`);
  throw new Error(`Welcome step "${step}": Continue never became available (${(await bodyText(p)).slice(0, 300)})`);
}

/** The welcome setup's "Step N of 8" number, or 0 when it is not showing. */
/** Every dumpsys alarm line about the app with the lines after it (tag, type, operation/intent). */
function alarmDetail() {
  return sh(`dumpsys alarm | grep -A5 -E "Alarm\\{[^}]*${PKG}"`).trim().slice(0, 6000);
}

/** The app's pending alarms in dumpsys alarm (not the past statistics). */
function pendingAlarms() {
  return sh(`dumpsys alarm | grep -E "Alarm\\{[^}]*${PKG}"`).split('\n').map((l) => l.trim()).filter(Boolean);
}

async function welcomeStep(p) {
  const m = (await bodyText(p)).match(/Step (\d+) of \d+/);
  return m ? Number(m[1]) : 0;
}

/** Moves the welcome setup to step n with its Back button, when a tap went one step too far. */
async function welcomeTo(t, n) {
  const p = t.page;
  for (let i = 0; i < 4; i += 1) {
    const now = await welcomeStep(p);
    if (!now || now <= n) return;
    t.note(`Welcome setup was on step ${now}, not ${n}: went back`);
    const back = await visible(p.getByRole('button', { name: /^Back$/ }), { enabled: true });
    if (!back) return;
    await press(back, 1200);
  }
}

/** The app's own "not found" screens (route or content item), not ordinary words in an article. */
const NOT_FOUND = /floated away|We could not find (it|that)|\b(Page|Deck|Drill|Game|Lesson|Mock test|Passage|Recording|Result|Sample|Task|Article) not found\b/;

/** Gets past the "saved sitting" choice and the section intro: presses Start buttons until the section's own screen shows. */
async function startSection(t, name) {
  const p = t.page;
  for (let i = 0; i < 4; i += 1) {
    const exact = await visible(p.getByRole('button', { name: new RegExp(`^Start ${name}\\b`, 'i') }), { enabled: true });
    const instead = await visible(p.getByRole('button', { name: /^Start .* instead/i }), { enabled: true });
    const b = instead || exact;
    if (!b) return;
    await press(b, 1500);
    await settle(p, 800);
  }
  t.fail(`The ${name} section did not start after pressing Start`);
}

/** A button inside the open dialog (confirmations), never one behind it. */
async function dialogButton(p, name) {
  return visible(p.locator('[role=dialog], [role=alertdialog]').getByRole('button', { name }), { enabled: true });
}

/** Picks a theme in Settings > Appearance by its radio value (system, light or dark). */
async function chooseTheme(p, value) {
  const ok = await p.evaluate((v) => {
    const input = document.querySelector(`input[type=radio][value="${v}"]`);
    if (!input) return false;
    (input.closest('label') ?? input).click();
    return true;
  }, value);
  if (!ok) throw new Error(`No ${value} theme option`);
  await sleep(900);
}

/** The switch in the settings row titled `title`. */
async function switchFor(p, title) {
  const tag = `c9-${title.replace(/\W+/g, '-').toLowerCase()}`;
  const found = await p.evaluate(({ title, tag }) => {
    const leaf = [...document.querySelectorAll('main *')].find((e) => e.children.length === 0 && e.textContent?.trim() === title);
    let n = leaf;
    while (n && !n.querySelector('[role=switch]')) n = n.parentElement;
    const sw = n?.querySelector('[role=switch]');
    if (!sw) return false;
    sw.setAttribute('data-c9-check', tag);
    return true;
  }, { title, tag });
  return found ? p.locator(`[data-c9-check="${tag}"]`) : null;
}

/** Every route in the router, with real ids from the content manifest. */
function allRoutes() {
  const m = manifest();
  const first = (list, n = 1) => (list || []).slice(0, n).map((e) => e.id);
  const pick = (list, pred) => (list || []).filter(pred).slice(0, 1).map((e) => e.id);
  const out = [
    '/', '/welcome', '/path', '/learn',
    '/listening', ...first(m.listening, 2).map((id) => `/listening/${id}`), ...pick(m.listening, (e) => e.hasMap).map((id) => `/listening/${id}`),
    '/reading', ...pick(m.reading, (e) => e.module === 'academic').map((id) => `/reading/${id}`), ...pick(m.reading, (e) => e.module === 'general').map((id) => `/reading/${id}`),
    '/writing', ...first(m.task1).map((id) => `/writing/task1/${id}`), ...pick(m.task1, (e) => e.visualType === 'map').map((id) => `/writing/task1/${id}`), ...pick(m.task1, (e) => e.visualType === 'process').map((id) => `/writing/task1/${id}`),
    ...first(m.letters).map((id) => `/writing/letter/${id}`), ...first(m.task2).map((id) => `/writing/task2/${id}`), '/writing/samples', ...first(m.bandSamples).map((id) => `/writing/samples/${id}`),
    '/speaking', ...first(m.part1).map((id) => `/speaking/part1/${id}`), ...first(m.cueCards).map((id) => `/speaking/cue/${id}`), '/speaking/pronunciation', '/speaking/simulator',
    '/vocabulary', ...first(m.vocabDecks).map((id) => `/vocabulary/deck/${id}`), ...first(m.vocabDecks).map((id) => `/vocabulary/learn/${id}`), '/vocabulary/review', ...first(m.vocabDecks).map((id) => `/vocabulary/quiz/${id}`), '/vocabulary/confused', '/vocabulary/spelling', '/vocabulary/paraphrase',
    '/grammar', ...first(m.grammar).map((id) => `/grammar/${id}`), '/grammar/mistakes',
    '/mock', ...first(m.mockTests).map((id) => `/mock/${id}`), ...pick(m.mockTests, (e) => e.module === 'general').map((id) => `/mock/${id}`), '/mock/result/does-not-exist',
    '/games', ...['word-match', 'synonym-sprint', 'spelling-bee', 'sentence-builder', 'cloud-catcher', 'word-scramble', 'collocation-connect', 'error-hunt', 'daily-challenge'].map((g) => `/games/${g}`),
    '/guide', ...first(m.articles).map((id) => `/guide/article/${id}`), '/guide/faq', '/guide/myths',
    '/tools', '/tools/band-calculator', '/tools/study-plan', '/tools/requirements', '/tools/test-day', '/tools/typing-check',
    '/progress', '/progress?tab=skills', '/progress?tab=history', '/progress?tab=mistakes', '/progress?tab=achievements', '/progress/drill/reading/true-false-not-given',
    '/settings', '/settings?section=data', '/settings?section=about',
    '/kit', '/dev/charts', '/dev/art', '/dev/questions', '/dev/exercises', '/dev/audio', '/dev/writing',
    '/this-route-does-not-exist',
  ];
  return [...new Set(out)];
}

/** Waits for a button to be visible and enabled (a player still loading its voices shows a spinner). */
async function waitEnabled(p, name, timeout) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await has(p, name)) return true;
    await sleep(500);
  }
  return false;
}

/** Answers a question set (Reading or Listening view): switches to the questions, answers everything shown. */
async function answerQuestionSet(t, label) {
  const p = t.page;
  const qTab = await visible(p.getByRole('radio', { name: /^Questions$/ }));
  if (qTab) {
    await press(qTab);
    await sleep(400);
  }
  let n = 0;
  for (let i = 0; i < 3; i += 1) {
    n += await answerPickers(p, 15);
    n += await fillVisible(p);
    await sleep(300);
  }
  const progress = (await bodyText(p)).match(/(\d+) of (\d+) answered/);
  t.note(`${label}: answered ${progress ? `${progress[1]} of ${progress[2]}` : `${n} controls`}`);
  if (progress && Number(progress[1]) === 0) t.fail(`${label}: no question could be answered`);
  return progress ? Number(progress[1]) : n;
}

/** Presses the set's finish button and confirms the "finish now?" question if it comes. */
async function finishSet(t, name) {
  const p = t.page;
  await tap(p, name);
  await sleep(400);
  for (const c of [/^Finish now$/, /^Submit( anyway| now)?$/, /^Finish/, /^Yes/, /^End/]) {
    const b = await dialogButton(p, c);
    if (b) {
      await press(b, 500);
      break;
    }
  }
  await settle(p);
  await dismissCelebrations(p);
}

export { answerQuestionSet, finishSet, assertScreen, ESSAY, manifest, adb, screencap, uiDump, uiFind, uiTap, go };
