import { createAppDependencies } from './create-app-dependencies';
import { createTestPorts } from './test-ports';

const start = (options?: Parameters<typeof createTestPorts>[0]) => {
  const fake = createTestPorts(options);
  const app = createAppDependencies(fake.ports);
  const words = () => app.i18n.t('settings.language.title');
  return { ...fake, app, words };
};

it('has the right language and direction before anything is drawn', () => {
  const { words, app } = start({ saved: { 'settings.language': 'ar' }, rtl: true });
  expect(words()).toBe('اللغة');
  expect(app.language.getState()).toEqual({ restarting: false, restartNeeded: false });
});

it('follows the language of the phone until the person chooses', () => {
  expect(start({ phone: ['ar-EG'], rtl: true }).words()).toBe('اللغة');
  expect(start({ phone: ['fr-FR'] }).words()).toBe('Language');
});

it('restarts at launch when the platform has the other direction', () => {
  const { app, log } = start({ saved: { 'settings.language': 'ar' } });
  expect(app.language.getState().restarting).toBe(true);
  expect(log).toContain('restart');
});

it('saves the choice first, then restarts, and shows no half-turned screen meanwhile', () => {
  const { app, log, words } = start();
  const listener = jest.fn();
  app.language.subscribe(listener);
  log.length = 0;

  app.settings.changeLanguage('ar');

  expect(log).toEqual([
    'save settings.language=ar',
    'setRtl true',
    'save settings.restartedFor=rtl',
    'restart',
  ]);
  expect(words()).toBe('Language');
  expect(app.language.getState().restarting).toBe(true);
  expect(listener).toHaveBeenCalled();
});

it('changes only the words when the direction stays', () => {
  const { app, log, words } = start({ phone: ['ar'], rtl: true });
  app.settings.changeLanguage('ar');
  expect(log).not.toContain('restart');
  expect(words()).toBe('اللغة');
});

it('shows the new words and asks for a restart by hand when it cannot restart', () => {
  const { app, words } = start({ canRestart: false });
  app.settings.changeLanguage('ar');
  expect(words()).toBe('اللغة');
  expect(app.language.getState()).toEqual({ restarting: false, restartNeeded: true });
});

it('does the same when the restart fails', async () => {
  const { app, words } = start({ restartFails: true });
  app.settings.changeLanguage('ar');
  await new Promise<void>((resolve) => setImmediate(resolve));
  expect(words()).toBe('اللغة');
  expect(app.language.getState()).toEqual({ restarting: false, restartNeeded: true });
});

it('leaves the direction alone when only the appearance changes', () => {
  const { app, log } = start();
  log.length = 0;
  app.settings.changeAppearance('dark');
  expect(log).toEqual(['save settings.appearance=dark', 'appearance dark']);
});
