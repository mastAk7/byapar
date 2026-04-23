const { withAndroidManifest } = require('@expo/config-plugins');

const withSmsPermissions = (config) => {
  return withAndroidManifest(config, async (config) => {
    const androidManifest = config.modResults;

    // Ensure manifest has uses-permission array
    if (!androidManifest.manifest['uses-permission']) {
      androidManifest.manifest['uses-permission'] = [];
    }

    const permissions = androidManifest.manifest['uses-permission'];
    const permissionArray = Array.isArray(permissions) ? permissions : [permissions];

    // Add SMS permissions if not already present
    const smsPermissions = [
      'android.permission.READ_SMS',
      'android.permission.RECEIVE_SMS',
    ];

    for (const permission of smsPermissions) {
      if (!permissionArray.some((p) => p['$']['android:name'] === permission)) {
        permissionArray.push({
          $: {
            'android:name': permission,
          },
        });
      }
    }

    androidManifest.manifest['uses-permission'] = permissionArray;

    // Add SMS receiver if not already present
    if (!androidManifest.manifest.application) {
      androidManifest.manifest.application = [{ 
        $: { 'android:name': '.MainApplication', 'android:label': '@string/app_name' },
        receiver: [] 
      }];
    }

    const application = androidManifest.manifest.application?.[0];
    if (!application) {
      return config;
    }

    if (!application['receiver']) {
      application['receiver'] = [];
    }

    const receivers = Array.isArray(application['receiver'])
      ? application['receiver']
      : [application['receiver']];

    const smsReceiverName = 'com.byapar.byapar.SMSBroadcastReceiver';
    if (!receivers.some((r) => r['$']['android:name'] === smsReceiverName)) {
      receivers.push({
        $: {
          'android:name': smsReceiverName,
          'android:enabled': 'true',
          'android:exported': 'true',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name': 'android.provider.Telephony.SMS_RECEIVED',
                },
              },
            ],
          },
        ],
      });
    }

    application['receiver'] = receivers;

    return config;
  });
};

module.exports = withSmsPermissions;
