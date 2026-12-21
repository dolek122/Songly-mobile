/**
 * Podpis wydań Androida tym samym kluczem co aplikacja Kotlin (androidApp/build.gradle.kts):
 * SONGLY_KEYSTORE_FILE, SONGLY_KEYSTORE_PASSWORD, SONGLY_KEY_ALIAS, SONGLY_KEY_PASSWORD
 * ze zmiennych środowiskowych albo z ~/.gradle/gradle.properties.
 *
 * Szablon `expo prebuild` podpisuje wydanie kluczem debug — takiego APK/AAB nie da się zainstalować
 * jako aktualizacji aplikacji Kotlin (inny podpis), a Google Play go odrzuca. Bez klucza zostaje
 * podpis debug, żeby lokalne `expo run:android --variant release` dalej działało.
 *
 * Dotyczy buildów lokalnych (prebuild + gradle). EAS Build podpisuje kluczem z `eas credentials`.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// songly: podpis wydania (plugins/withReleaseSigning.js)';

const HELPERS = `${MARKER}
def songlySecret = { String name -> System.getenv(name) ?: project.findProperty(name) }
def songlyKeystore = songlySecret('SONGLY_KEYSTORE_FILE')
if (songlyKeystore == null) {
    logger.warn('songly: brak SONGLY_KEYSTORE_FILE — wydanie zostanie podpisane kluczem debug')
}
`;

const RELEASE_SIGNING_CONFIG = `signingConfigs {
        if (songlyKeystore != null) {
            release {
                storeFile file(songlyKeystore)
                storePassword songlySecret('SONGLY_KEYSTORE_PASSWORD')
                keyAlias songlySecret('SONGLY_KEY_ALIAS')
                keyPassword songlySecret('SONGLY_KEY_PASSWORD')
            }
        }`;

function applyReleaseSigning(contents) {
  if (contents.includes(MARKER)) return contents;

  const androidBlock = /^android\s*\{/m;
  const signingConfigs = /signingConfigs\s*\{/;
  // signingConfig w bloku release { … } wewnątrz buildTypes — pierwsze wystąpienie po "release {".
  const releaseSigning = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/;
  for (const [name, pattern] of [
    ['android {', androidBlock],
    ['signingConfigs {', signingConfigs],
    ['buildTypes.release.signingConfig', releaseSigning],
  ]) {
    if (!pattern.test(contents)) {
      throw new Error(`withReleaseSigning: nie znaleziono "${name}" w android/app/build.gradle — szablon się zmienił`);
    }
  }

  return contents
    .replace(androidBlock, (match) => `${HELPERS}\n${match}`)
    .replace(signingConfigs, RELEASE_SIGNING_CONFIG)
    .replace(releaseSigning, '$1signingConfig songlyKeystore != null ? signingConfigs.release : signingConfigs.debug');
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withReleaseSigning: obsługiwany jest tylko android/app/build.gradle (Groovy)');
    }
    cfg.modResults.contents = applyReleaseSigning(cfg.modResults.contents);
    return cfg;
  });
};

module.exports.applyReleaseSigning = applyReleaseSigning;
