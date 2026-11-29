const { withGradleProperties } = require('expo/config-plugins');

/**
 * Gradle settings for faster local Android builds. Applied on every `expo prebuild`, so
 * they survive regenerating android/ (never edit android/gradle.properties by hand).
 *
 * - More memory for the Gradle daemon. The generated default (2 GB) causes heavy garbage
 *   collection on React Native builds.
 * - Gradle build cache, so unchanged tasks are reused between builds and after `--clean`.
 * - Native code compiled for arm64-v8a only, instead of 4 CPU architectures. That covers
 *   Apple-silicon emulators and modern Android phones. To build for every architecture
 *   (e.g. an old 32-bit phone or a store release), run `ANDROID_ABIS=all pnpm build`.
 */
const FAST_BUILD_PROPERTIES = {
  'org.gradle.jvmargs': '-Xmx6g -XX:MaxMetaspaceSize=1g -XX:+HeapDumpOnOutOfMemoryError',
  'org.gradle.caching': 'true',
  'org.gradle.parallel': 'true',
  reactNativeArchitectures: 'arm64-v8a',
};

function setProperty(properties, key, value) {
  const existing = properties.find((item) => item.type === 'property' && item.key === key);
  if (existing) {
    existing.value = value;
  } else {
    properties.push({ type: 'property', key, value });
  }
}

module.exports = function withFastGradleBuild(config) {
  return withGradleProperties(config, (gradleConfig) => {
    for (const [key, value] of Object.entries(FAST_BUILD_PROPERTIES)) {
      setProperty(gradleConfig.modResults, key, value);
    }
    return gradleConfig;
  });
};
