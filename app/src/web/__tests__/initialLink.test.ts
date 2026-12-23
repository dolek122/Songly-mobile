type InitialLink = typeof import('../initialLink');
type PendingLinks = typeof import('../../session/pendingLinks');

function open(pathname: string, search = '') {
  const replaceState = jest.fn();
  jest.resetModules();
  jest.doMock('react-native', () => ({ Platform: { OS: 'web' } }));
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { location: { pathname, search }, history: { replaceState } },
  });
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { takeInitialPath } = require('../initialLink') as InitialLink;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { pendingLinks } = require('../../session/pendingLinks') as PendingLinks;
  return { takeInitialPath, pendingLinks, replaceState };
}

describe('adres, z którym otwarto stronę', () => {
  it('link z maila trafia do sesji, a token znika z adresu', () => {
    const { takeInitialPath, pendingLinks, replaceState } = open('/verify-email', '?token=abc');
    expect(pendingLinks.takeAuthLink()).toEqual({ kind: 'verify-email', token: 'abc' });
    expect(replaceState).toHaveBeenCalledWith(null, '', '/');
    expect(takeInitialPath('app')).toBeNull();
  });

  it('powrót ze Spotify trafia do sesji', () => {
    const { pendingLinks } = open('/now-playing/spotify', '?result=authorized&ticket=t1');
    expect(pendingLinks.takeSpotify()).toEqual({ result: 'authorized', ticket: 't1' });
  });

  it('zwykła podstrona jest zapamiętana na jedno otwarcie', () => {
    const { takeInitialPath, replaceState } = open('/post/1', '?x=2');
    expect(replaceState).not.toHaveBeenCalled();
    expect(takeInitialPath('app')).toBe('/post/1?x=2');
    expect(takeInitialPath('app')).toBeNull();
  });

  it('rejestracja otwiera się przed zalogowaniem, a nie po nim', () => {
    const { takeInitialPath } = open('/register');
    expect(takeInitialPath('app')).toBeNull();
    expect(takeInitialPath('auth')).toBe('/register');
  });

  it.each(['/', '/login', '/onboarding'])('%s nie wymaga powrotu', (path) => {
    expect(open(path).takeInitialPath('app')).toBeNull();
  });
});
