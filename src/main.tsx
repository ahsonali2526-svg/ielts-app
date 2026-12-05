import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/source-serif-4';
import './styles/index.css';
import { App } from './App';
import { installBackButton } from './lib/native/backButton';
import { installReminders } from './lib/native/reminders';
import { installSystemTheme } from './lib/native/systemTheme';
import { registerOffline } from './lib/offline';
import { installNativeRecognition } from './lib/speech/native-recognition';
import { installNativeSpeech } from './lib/speech/native-tts';
import { router } from './shell/router';

// Inside the Android app the WebView has no speech: use the phone's own voices and recogniser instead.
installNativeSpeech();
installNativeRecognition();
// Keep the phone's study reminders in step with the learner's settings (Android app only).
installReminders();
// Follow the phone's light or dark mode live for the "Auto" theme (Android app only).
installSystemTheme();
// The Android Back button: close what is open, then the previous screen, the screen above, or leave from Home.
installBackButton(router);

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

registerOffline();
