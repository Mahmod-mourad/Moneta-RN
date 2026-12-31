// What happens to a phone while a flow runs, and Maestro cannot do by itself. `scripts/e2e.sh`
// starts it and stops it. Listens on this Mac only.
//   POST /owner     the right face or finger, once somebody asks for it
//   POST /stranger  a wrong one
//   POST /offline   the phone has no network
//   POST /online    it has one again
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';

const [platform, device, adb] = process.argv.slice(2);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const run = (command, ...args) => execFileSync(command, args, { encoding: 'utf8' });

const FACE = 'com.apple.BiometricKit_Sim.pearl';
/** True while a sheet of Android waits for a finger. */
const isAskedOnAndroid = () =>
  !run(adb, '-s', device, 'shell', 'dumpsys', 'biometric').includes('CurrentSession: null');

async function showFinger(id) {
  for (let tries = 0; tries < 40 && !isAskedOnAndroid(); tries += 1) await pause(250);
  // The sheet slides in first.
  await pause(800);
  await touch(id);
}

async function touch(id) {
  run(adb, '-s', device, 'emu', 'finger', 'touch', id);
  await pause(300);
  run(adb, '-s', device, 'emu', 'finger', 'remove');
}

/** A slow emulator can miss the first touch. The right finger closes the sheet, so that shows it. */
async function showOwner() {
  await showFinger('1');
  for (let tries = 0; tries < 3; tries += 1) {
    await pause(1500);
    if (!isAskedOnAndroid()) return;
    await touch('1');
  }
}

async function showFace(answer) {
  // The simulator does not say when it looks for a face, and forgets one that comes too early.
  await pause(2500);
  run('xcrun', 'simctl', 'spawn', device, 'notifyutil', '-p', `${FACE}.${answer}`);
}

/**
 * Android has a switch for this. The simulator uses the network of this Mac, which nobody wants to
 * lose, so there the running app is told by its debugger what `expo-network` would tell it.
 */
async function setNetwork(isOnline) {
  if (platform === 'android') {
    // Airplane mode leaves the cable alone, and the bank on this Mac is reached through the cable.
    const cable = isOnline ? ['tcp:3111', 'tcp:3111'] : ['--remove', 'tcp:3111'];
    run(adb, '-s', device, 'reverse', ...cable);
    const airplane = isOnline ? 'disable' : 'enable';
    run(adb, '-s', device, 'shell', 'cmd', 'connectivity', 'airplane-mode', airplane);
    return pause(1500);
  }
  const pages = await (await fetch('http://localhost:8081/json/list')).json();
  const page = pages.find(({ deviceName, title }) =>
    `${deviceName} ${title}`.includes('Moneta RN'),
  );
  if (page === undefined) throw new Error('No debugger for the app on "Moneta RN"');
  const said = await evaluate(page.webSocketDebuggerUrl, tellNetwork(isOnline));
  if (said !== isOnline) throw new Error(`The app still says online: ${said}`);
}

/** Runs in the app: finds TanStack Query among the modules of the development build. */
const tellNetwork = (isOnline) => `(() => {
  for (const module of globalThis.__r.getModules().values()) {
    const manager = module.isInitialized && module.publicModule.exports?.onlineManager;
    if (!manager?.setOnline) continue;
    manager.setOnline(${isOnline});
    return manager.isOnline();
  }
  return 'TanStack Query is not there';
})()`;

function evaluate(address, expression) {
  return new Promise((resolve, reject) => {
    // Metro lets in its own debugger page and no other. This is the same one, without the page.
    const socket = new WebSocket(address, { headers: { Origin: 'http://localhost:8081' } });
    const late = setTimeout(() => reject(new Error('The debugger did not answer')), 10_000);
    socket.onerror = () => reject(new Error('The debugger could not be reached'));
    socket.onopen = () => {
      const params = { expression, returnByValue: true };
      socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params }));
    };
    socket.onmessage = ({ data }) => {
      const { id, result } = JSON.parse(data);
      if (id !== 1) return;
      clearTimeout(late);
      socket.close();
      resolve(result.result.value);
    };
  });
}

const ANSWERS = {
  '/owner': () => (platform === 'ios' ? showFace('match') : showOwner()),
  '/offline': () => setNetwork(false),
  '/online': () => setNetwork(true),
  '/stranger': () => (platform === 'ios' ? showFace('nomatch') : showFinger('9')),
};

createServer((request, response) => {
  // A browser names the page that asks. No web page may touch the sensor.
  const isPage = request.headers.origin !== undefined;
  const answer = request.method === 'POST' && !isPage ? ANSWERS[request.url] : undefined;
  if (answer === undefined) return response.writeHead(404).end();
  answer().then(
    () => response.writeHead(204).end(),
    (error) => response.writeHead(500).end(String(error)),
  );
}).listen(3112, '127.0.0.1');
