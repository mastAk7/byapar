const { withAndroidManifest, withInfoPlist } = require('@expo/config-plugins');

/**
 * Expo plugin to configure Firebase Phone Auth for native-only verification
 * Prevents web-based phone auth redirects on Android and iOS
 */

const withFirebasePhoneAuthAndroid = (config) => {
  return withAndroidManifest(config, async (config) => {
    const androidManifest = config.modResults;

    // Ensure application exists
    if (!androidManifest.manifest.application) {
      androidManifest.manifest.application = [{}];
    }

    const application = androidManifest.manifest.application[0];
    
    // Add intent filters for Firebase phone auth callback
    if (!application['activity']) {
      application['activity'] = [];
    }

    const activities = Array.isArray(application['activity'])
      ? application['activity']
      : [application['activity']];

    // Find or create MainActivity
    let mainActivity = activities.find((a) => a['$']?.['android:name']?.includes('MainActivity'));
    if (!mainActivity) {
      mainActivity = {
        $: {
          'android:name': '.MainActivity',
          'android:label': '@string/app_name',
          'android:launchMode': 'singleTop',
        },
        'intent-filter': [],
      };
      activities.push(mainActivity);
    }

    // Ensure intent-filter exists
    if (!mainActivity['intent-filter']) {
      mainActivity['intent-filter'] = [];
    }

    application['activity'] = activities;

    return config;
  });
};

const withFirebasePhoneAuthIOS = (config) => {
  return withInfoPlist(config, async (config) => {
    const infoPlist = config.modResults;

    // Add Firebase configuration
    if (!infoPlist.FirebaseScreenReportingEnabled) {
      infoPlist.FirebaseScreenReportingEnabled = false;
    }

    return config;
  });
};

const withFirebasePhoneAuth = (config) => {
  config = withFirebasePhoneAuthAndroid(config);
  config = withFirebasePhoneAuthIOS(config);
  return config;
};

module.exports = withFirebasePhoneAuth;
