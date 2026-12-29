import JSZip from 'jszip';
import { MANIFEST_JSON, BACKGROUND_JS } from './manifestAndBackground';
import { CONTENT_JS } from './contentScript';
import { OFFSCREEN_HTML, OFFSCREEN_JS, PRE_ROLL_WORKLET_JS } from './offscreenFiles';
import { POPUP_HTML, POPUP_JS, NOTES_HTML, NOTES_JS } from './popupAndNotes';
import { WEBSITE_BRIDGE_JS } from './websiteBridge';

export interface ExtensionFile {
  name: string;
  content: string;
}

export const EXTENSION_FILES: ExtensionFile[] = [
  { name: 'manifest.json', content: MANIFEST_JSON },
  { name: 'background.js', content: BACKGROUND_JS },
  { name: 'content.js', content: CONTENT_JS },
  { name: 'website-bridge.js', content: WEBSITE_BRIDGE_JS },
  { name: 'offscreen.html', content: OFFSCREEN_HTML },
  { name: 'offscreen.js', content: OFFSCREEN_JS },
  { name: 'pre-roll-worklet.js', content: PRE_ROLL_WORKLET_JS },
  { name: 'popup.html', content: POPUP_HTML },
  { name: 'popup.js', content: POPUP_JS },
  { name: 'notes.html', content: NOTES_HTML },
  { name: 'notes.js', content: NOTES_JS },
];

export async function downloadNotesExtensionZip(): Promise<void> {
  const zip = new JSZip();

  for (const file of EXTENSION_FILES) {
    zip.file(file.name, file.content);
  }

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Notes-Extension.zip';
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 2000);
}
