import { extractLinkToken, parseAuthLink, parseSpotifyConnectResult } from '../links';

describe('extractLinkToken', () => {
  it('wyciąga token z pełnego linku', () => {
    expect(extractLinkToken('http://localhost:3000/verify-email?token=aB3_x-9')).toBe('aB3_x-9');
  });
  it('znajduje token, który nie jest pierwszym parametrem', () => {
    expect(extractLinkToken('https://songly.app/verify?lang=pl&token=abc&utm=mail')).toBe('abc');
  });
  it('przyjmuje sam token z białymi znakami', () => {
    expect(extractLinkToken('  abc_DEF-123\n')).toBe('abc_DEF-123');
  });
  it('odrzuca pusty tekst i link bez tokenu', () => {
    expect(extractLinkToken('   ')).toBeNull();
    expect(extractLinkToken('http://localhost:3000/verify-email')).toBeNull();
  });
});

describe('parseAuthLink', () => {
  it('rozpoznaje link weryfikacyjny i resetu hasła', () => {
    expect(parseAuthLink('songly://verify-email?token=aB3_x-9')).toEqual({ kind: 'verify-email', token: 'aB3_x-9' });
    expect(parseAuthLink('songly://reset-password?token=abc')).toEqual({ kind: 'reset-password', token: 'abc' });
  });
  it('toleruje wielkość liter i ukośnik', () => {
    expect(parseAuthLink('SONGLY://Verify-Email/?token=abc')).toEqual({ kind: 'verify-email', token: 'abc' });
  });
  it('odrzuca link bez tokenu', () => {
    expect(parseAuthLink('songly://verify-email')).toBeNull();
    expect(parseAuthLink('songly://reset-password?token=')).toBeNull();
  });
  it('odrzuca inne hosty i schematy', () => {
    expect(parseAuthLink('songly://verify-emailx?token=abc')).toBeNull();
    expect(parseAuthLink('songly://profile?token=abc')).toBeNull();
    expect(parseAuthLink('https://songly.app/verify-email?token=abc')).toBeNull();
  });
});

describe('parseSpotifyConnectResult', () => {
  it('rozpoznaje każdy wynik', () => {
    expect(parseSpotifyConnectResult('songly://now-playing/spotify?result=authorized&ticket=t1cket_-x')).toEqual({
      result: 'authorized',
      ticket: 't1cket_-x',
    });
    expect(parseSpotifyConnectResult('songly://now-playing/spotify?result=denied')).toEqual({ result: 'denied' });
    expect(parseSpotifyConnectResult('songly://now-playing/spotify?result=error&code=INVALID_OAUTH_STATE')).toEqual({
      result: 'failed',
      code: 'INVALID_OAUTH_STATE',
    });
  });
  it('authorized bez biletu to porażka', () => {
    expect(parseSpotifyConnectResult('songly://now-playing/spotify?result=authorized')).toEqual({
      result: 'failed',
      code: null,
    });
    expect(parseSpotifyConnectResult('songly://now-playing/spotify?result=authorized&ticket=')).toEqual({
      result: 'failed',
      code: null,
    });
  });
  it('error bez kodu to nadal porażka', () => {
    expect(parseSpotifyConnectResult('songly://now-playing/spotify?result=error')).toEqual({
      result: 'failed',
      code: null,
    });
  });
  it('toleruje wielkość liter, ukośnik i kolejność parametrów', () => {
    expect(
      parseSpotifyConnectResult('SONGLY://Now-Playing/Spotify/?code=MUSIC_PROVIDER_ERROR&result=error'),
    ).toEqual({ result: 'failed', code: 'MUSIC_PROVIDER_ERROR' });
  });
  it('odrzuca nieznane wyniki i inne linki', () => {
    expect(parseSpotifyConnectResult('songly://now-playing/spotify?result=connected')).toBeNull();
    expect(parseSpotifyConnectResult('songly://now-playing/spotify?result=pending')).toBeNull();
    expect(parseSpotifyConnectResult('songly://now-playing/spotify')).toBeNull();
    expect(parseSpotifyConnectResult('songly://now-playing/spotifyx?result=connected')).toBeNull();
    expect(parseSpotifyConnectResult('songly://verify-email?token=abc&result=connected')).toBeNull();
    expect(parseSpotifyConnectResult('https://songly.app/now-playing/spotify?result=connected')).toBeNull();
  });
});
