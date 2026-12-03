const { withInfoPlist, withMainActivity } = require('expo/config-plugins');

const ANDROID_HIGH_REFRESH_BLOCK = `    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      try {
        val activeDisplay = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
          display
        } else {
          @Suppress("DEPRECATION")
          windowManager.defaultDisplay
        }
        val bestMode = activeDisplay?.supportedModes?.maxByOrNull { it.refreshRate }
        if (bestMode != null) {
          val params = window.attributes
          params.preferredDisplayModeId = bestMode.modeId
          window.attributes = params
        }
      } catch (_: Throwable) {
      }
    }`;

module.exports = function withHighRefreshRate(config) {
  config = withInfoPlist(config, (mod) => {
    mod.modResults.CADisableMinimumFrameDurationOnPhone = true;
    return mod;
  });

  config = withMainActivity(config, (mod) => {
    let contents = mod.modResults.contents;
    if (contents.includes('preferredDisplayModeId')) {
      return mod;
    }

    if (!contents.includes('import android.os.Build')) {
      contents = contents.replace(
        /(^package[^\r\n]+[\r\n]+)/m,
        '$1import android.os.Build\n',
      );
    }

    if (contents.includes('super.onCreate(null)')) {
      contents = contents.replace(
        'super.onCreate(null)',
        `super.onCreate(null)\n${ANDROID_HIGH_REFRESH_BLOCK}`,
      );
    } else if (contents.includes('super.onCreate(savedInstanceState)')) {
      contents = contents.replace(
        'super.onCreate(savedInstanceState)',
        `super.onCreate(savedInstanceState)\n${ANDROID_HIGH_REFRESH_BLOCK}`,
      );
    }

    mod.modResults.contents = contents;
    return mod;
  });

  return config;
};
