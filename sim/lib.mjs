// Shared by run.mjs: starts the game's dev server and drives headless Chromium pages that run js/dev/sim.js.
import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SLUG = [
  'axe', 'shaman', 'bow', 'druid', 'claws', 'guardian', 'fire', 'alchemy', 'hammer', 'spear',
  'ice', 'necro', 'daggers', 'illusion', 'warlock', 'windblade', 'bard', 'priest', 'mud',
];

// three.js and peerjs come from CDNs; keep a local copy so the simulation runs offline and doesn't hit the network once per page.
const CDN_LIBRARIES = [
  {
    pattern: /cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js/,
    url: 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
    cacheName: 'three.min.js',
  },
  {
    pattern: /cdn\.jsdelivr\.net\/npm\/peerjs@1\.5\.5\/dist\/peerjs\.min\.js/,
    url: 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js',
    cacheName: 'peerjs.min.js',
  },
];

// Returns the bytes of a CDN file, downloading it into sim/.cache on first use.
async function cdnCache(url, name) {
  const cacheFile = path.join(ROOT, 'sim', '.cache', name);
  if (!fs.existsSync(cacheFile)) {
    fs.mkdirSync(path.dirname(cacheFile), {recursive: true});
    const response = await fetch(url);
    if (!response.ok) {
      throw Error('no se pudo bajar ' + url);
    }
    fs.writeFileSync(cacheFile, Buffer.from(await response.arrayBuffer()));
  }
  return fs.readFileSync(cacheFile);
}

// Finds a Chromium executable: $CHROMIUM, or the newest one installed by playwright (undefined when none).
export function findChromium() {
  if (process.env.CHROMIUM) {
    return process.env.CHROMIUM;
  }
  const macCache = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  const linuxCache = path.join(os.homedir(), '.cache/ms-playwright');
  const executablePaths = [
    'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
    'chrome-linux/chrome',
    'chrome-win/chrome.exe',
  ];
  for (const cacheDir of [macCache, linuxCache]) {
    if (!fs.existsSync(cacheDir)) {
      continue;
    }
    const chromiumDirs = fs.readdirSync(cacheDir).filter((name) => /^chromium-\d+$/.test(name)).sort().reverse();
    for (const chromiumDir of chromiumDirs) {
      for (const relativePath of executablePaths) {
        const executable = path.join(cacheDir, chromiumDir, relativePath);
        if (fs.existsSync(executable)) {
          return executable;
        }
      }
    }
  }
  return undefined;
}

// Starts the vite dev server on a free port; returns the server and its url.
export async function startServer() {
  const server = await createServer({
    root: ROOT,
    logLevel: 'silent',
    server: {port: 0, host: '127.0.0.1', open: false},
    clearScreen: false,
  });
  await server.listen();
  const address = server.httpServer.address();
  return {server, url: 'http://127.0.0.1:' + address.port + '/'};
}

// Launches headless Chromium with software GL and no background throttling.
export async function launch() {
  const executablePath = findChromium();
  return chromium.launch({
    executablePath,
    headless: true,
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--mute-audio',
    ],
  });
}

// Opens a game page in sim mode (js/dev/sim.js) and waits until window.SIM is ready; returns the page with its context in page.ctx.
export async function openPage(browser, url, log = () => {}, extra = '') {
  const context = await browser.newContext({viewport: {width: 640, height: 360}});
  const page = await context.newPage();
  for (const library of CDN_LIBRARIES) {
    const body = await cdnCache(library.url, library.cacheName);
    await page.route(library.pattern, (route) => route.fulfill({body, contentType: 'application/javascript'}));
  }
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
  page.on('pageerror', (error) => log('[pageerror] ' + error.message));
  await page.goto(url + '?sim=1' + extra, {waitUntil: 'load'});
  await page.waitForFunction(() => window.SIM && window.SIM.ready, null, {timeout: 60000});
  await page.waitForTimeout(800); // the game bakes its models 200 ms after loading; starting before that would change the random stream
  page.ctx = context;
  return page;
}
