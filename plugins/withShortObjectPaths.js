const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Windows builds fail when a C++ object path passes 260 characters. CMake can replace
 * a long object path with an md5 hash, but only when the hashed name fits under
 * CMAKE_OBJECT_PATH_MAX. react-native-gesture-handler 3.x has a deeply nested
 * shadow-node source; its hashed path needs ~227 characters, so the limit must be
 * above that (220 is too low and CMake silently keeps the long path) and below 260.
 * Harmless on macOS and Linux, where the limit does not exist.
 */
const OBJECT_PATH_MAX = 250;

module.exports = function withShortObjectPaths(config) {
  return withAppBuildGradle(config, (mod) => {
    const marker = 'CMAKE_OBJECT_PATH_MAX';
    if (!mod.modResults.contents.includes(marker)) {
      mod.modResults.contents = mod.modResults.contents.replace(
        /defaultConfig \{/,
        `defaultConfig {
        externalNativeBuild {
            cmake {
                arguments "-D${marker}=${OBJECT_PATH_MAX}"
            }
        }`,
      );
    }
    return mod;
  });
};
