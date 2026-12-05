// Web mode only (FAKE_SPEECH=1): a pretend speech engine with English voices, so the checks' "audio plays" paths
// can be developed in a headless browser that has no voices. Never used on Android.
(() => {
  const voices = [
    { name: 'Fake British', lang: 'en-GB', voiceURI: 'en-gb-x-fake-local', localService: true, default: true },
    { name: 'Fake American', lang: 'en-US', voiceURI: 'en-us-x-fake-local', localService: true, default: false },
  ];
  class U { constructor(t) { this.text = t ?? ''; this.lang = ''; this.voice = null; this.rate = 1; this.pitch = 1; this.volume = 1; } addEventListener() {} removeEventListener() {} }
  const s = {
    speaking: false, pending: false, paused: false, onvoiceschanged: null,
    getVoices: () => voices.slice(),
    speak(u) { this.speaking = true; setTimeout(() => u.onstart?.({ type: 'start' }), 20); setTimeout(() => { this.speaking = false; u.onend?.({ type: 'end' }); }, Math.min(1500, 40 * (u.text?.length ?? 10))); },
    cancel() { this.speaking = false; }, pause() {}, resume() {},
    addEventListener() {}, removeEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: s, configurable: true });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: U, configurable: true });
})();
