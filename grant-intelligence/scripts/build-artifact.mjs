// Turns the Vite build into one self-contained page fragment for a Claude artifact.
// The artifact host wraps the fragment in its own <html>/<head>/<body>, so none are written here.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const js = readFileSync(resolve(root, 'dist-artifact/app.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
const css = readFileSync(resolve(root, 'dist-artifact/app.css'), 'utf8').replace(/<\/style/gi, '<\\/style');
const page = `<title>Delta Drills Grant Intelligence</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500&family=Inter:wght@400;500;600&display=swap">
<style>${css}</style>
<div id="root"></div>
<script>${js}</script>
`;
const out = process.argv[2] || resolve(root, 'dist-artifact/grant-intelligence.html');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, page);
console.log(`${out}  ${(page.length / 1024).toFixed(0)} KB`);
