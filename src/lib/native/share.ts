/**
 * Save a backup on the phone. The Android WebView has no download handler, so a browser-style download would save
 * nothing; instead the file is written to the app's cache folder and handed to the system share sheet, where the
 * learner picks Files, Drive, WhatsApp or email. Only a share the system confirms counts as done.
 */
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isNative } from './notifications';

export type ShareFileResult = 'shared' | 'cancelled' | 'failed' | 'unsupported';

/** Words the share plugin uses when the learner closes the sheet without choosing an app. */
const CANCELLED = /cancel/i;

export async function shareTextFile(text: string, fileName: string, title: string): Promise<ShareFileResult> {
  if (!isNative()) return 'unsupported';
  let uri: string;
  try {
    const written = await Filesystem.writeFile({ path: fileName, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    uri = written.uri;
  } catch {
    return 'failed';
  }
  try {
    await Share.share({ title, files: [uri], dialogTitle: title });
    return 'shared';
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return CANCELLED.test(message) ? 'cancelled' : 'failed';
  }
}
