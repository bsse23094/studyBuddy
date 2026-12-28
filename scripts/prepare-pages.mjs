// GitHub Pages serves 404.html for deep links. Keep the requested pathname
// intact and boot the same Angular app using the absolute deployment base.
import { copyFile, readFile } from 'node:fs/promises';
const root = new URL('../dist/study-buddy/browser/', import.meta.url);
const index = new URL('index.html',root);
const html = await readFile(index,'utf8');
if (!html.includes('<base href="/studyBuddy/">')) {
  throw new Error('Build with --base-href=/studyBuddy/ before preparing Pages.');
}
await copyFile(index,new URL('404.html',root));
console.log('Pages fallback generated from exact built index.html; no path redirects.');
