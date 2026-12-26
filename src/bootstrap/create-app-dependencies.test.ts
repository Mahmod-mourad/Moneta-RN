import { createAppDependencies } from './create-app-dependencies';
import { createTestPorts } from './test-ports';

const ARABIC = { saved: { 'settings.language': 'ar' } };

const start = (options?: Parameters<typeof createTestPorts>[0]) => {
  const fake = createTestPorts(options);
  const { settings, i18n } = createAppDependencies(fake.ports);
  const directions = () => fake.log.filter((line) => line.startsWith('direction'));
  return { ...fake, settings, i18n, directions };
};

it('has the saved language and its direction before anything is drawn', () => {
  const { i18n, directions } = start(ARABIC);
  expect(i18n.language).toBe('ar');
  expect(i18n.t('tabs.home')).toBe('الرئيسية');
  expect(directions()).toEqual(['direction rtl']);
});

it('changes the words and the direction at once, both ways, without a restart', () => {
  const { settings, i18n, directions } = start();
  settings.changeLanguage('ar');
  expect(i18n.t('tabs.home')).toBe('الرئيسية');
  settings.changeLanguage('en');
  expect(i18n.t('tabs.home')).toBe('Home');
  expect(directions()).toEqual(['direction ltr', 'direction rtl', 'direction ltr']);
});

describe('a saved session', () => {
  const restore = async (breakStorage: boolean) => {
    const { ports } = createTestPorts();
    if (breakStorage) {
      const { storage } = ports;
      ports.storage = {
        ...storage,
        get: (key) => {
          if (key === 'installed') throw new Error('disk');
          return storage.get(key);
        },
      };
    }
    const { auth } = createAppDependencies(ports);
    await auth.session.restore();
    return auth.session.getState().status;
  };

  it('is used at the next start', async () => {
    expect(await restore(false)).toBe('signedIn');
  });

  it('is not used when nobody can say whether it belongs to this installation', async () => {
    expect(await restore(true)).toBe('signedOut');
  });
});

it('leaves the language alone when something else changes', () => {
  const { settings, directions } = start(ARABIC);
  settings.changeAppearance('dark');
  expect(directions()).toHaveLength(1);
});

it('leaves it alone when the choice changes and the language does not', () => {
  const { settings, directions } = start({ phone: ['ar-EG'] });
  settings.changeLanguage('ar');
  expect(directions()).toHaveLength(1);
});

it('follows the phone when it comes back with another language', () => {
  const { returnWithPhoneIn, i18n, directions } = start();
  returnWithPhoneIn(['ar-AE', 'en']);
  expect(i18n.language).toBe('ar');
  expect(directions()).toEqual(['direction ltr', 'direction rtl']);
});

it('keeps a chosen language whatever the phone does', () => {
  const { returnWithPhoneIn, i18n, directions } = start(ARABIC);
  returnWithPhoneIn(['en-GB']);
  expect(i18n.language).toBe('ar');
  expect(directions()).toHaveLength(1);
});
