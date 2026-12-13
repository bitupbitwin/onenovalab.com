type InstallRequest = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

let pending: InstallRequest | undefined;

export function captureInstall(event: Event) {
  pending = event as InstallRequest;
}

export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export async function install() {
  const request = pending;
  if (!request) return 'manual';
  pending = undefined;
  await request.prompt();
  return (await request.userChoice).outcome;
}

export async function prepareOffline() {
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) throw Error('unsupported');
  const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
  if (registration.active) return;
  const worker = registration.installing ?? registration.waiting;
  if (!worker) throw Error('unavailable');
  await new Promise<void>((resolve, reject) => {
    const check = () => {
      if (worker.state === 'activated') resolve();
      else if (worker.state === 'redundant') reject(Error('unavailable'));
      else return;
      worker.removeEventListener('statechange', check);
    };
    worker.addEventListener('statechange', check);
    check();
  });
}
