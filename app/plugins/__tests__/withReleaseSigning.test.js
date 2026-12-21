/* global describe, it, expect */
const { applyReleaseSigning } = require('../withReleaseSigning');

// Fragment android/app/build.gradle z szablonu `expo prebuild` (SDK 58).
const TEMPLATE = `def jscFlavor = 'io.github.react-native-community:jsc-android:2026004.+'

android {
    namespace 'com.songly.android'
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
        }
    }
}
`;

describe('withReleaseSigning', () => {
  const result = applyReleaseSigning(TEMPLATE);

  it('czyta klucz z tych samych zmiennych co aplikacja Kotlin', () => {
    for (const name of ['SONGLY_KEYSTORE_FILE', 'SONGLY_KEYSTORE_PASSWORD', 'SONGLY_KEY_ALIAS', 'SONGLY_KEY_PASSWORD']) {
      expect(result).toContain(`'${name}'`);
    }
    expect(result.indexOf('def songlyKeystore')).toBeLessThan(result.indexOf('android {'));
  });

  it('podpisuje wydanie kluczem release, a debug zostawia bez zmian', () => {
    const debugBlock = result.slice(result.indexOf('buildTypes {'), result.indexOf('release {', result.indexOf('buildTypes {')));
    expect(debugBlock).toContain('signingConfig signingConfigs.debug');
    expect(result).toContain('signingConfig songlyKeystore != null ? signingConfigs.release : signingConfigs.debug');
    expect(result.match(/signingConfig signingConfigs\.debug/g)).toHaveLength(1);
  });

  it('jest idempotentny', () => {
    expect(applyReleaseSigning(result)).toBe(result);
  });

  it('zgłasza błąd, gdy szablon się zmienił', () => {
    expect(() => applyReleaseSigning(TEMPLATE.replace('signingConfigs {', 'signing {'))).toThrow(/signingConfigs/);
  });
});
