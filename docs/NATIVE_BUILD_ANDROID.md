# Native Android Build (Byapar)

This project is set up for **development builds** (native Android app with all native modules: Firebase, Turso, etc.). Use this when you need the full app on device/emulator, not Expo Go.

---

## What you need

1. **Node.js** (v18+ recommended)  
   - Already used for `npm run start`.

2. **Android Studio** (or Android SDK + CLI)  
   - [Download Android Studio](https://developer.android.com/studio)  
   - Install **Android SDK** (API 34+ recommended).  
   - In Android Studio: **SDK Manager** → install **Android SDK Build-Tools**, **Platform-Tools**, and at least one **System Image** (e.g. API 35) for the emulator.

3. **JDK 17**  
   - Android Studio usually bundles it.  
   - Or install separately: `brew install openjdk@17` (macOS).

4. **Environment variables (optional but recommended)**  
   - `ANDROID_HOME` = path to Android SDK (e.g. `~/Library/Android/sdk` on macOS).  
   - Add to `PATH`: `$ANDROID_HOME/platform-tools` and `$ANDROID_HOME/emulator` so `adb` and `emulator` work from the terminal.

5. **Emulator or physical device**  
   - **Emulator**: In Android Studio, **Device Manager** → Create Device → pick a device (e.g. Pixel 7) and an API 35 system image.  
   - **Physical device**: Enable **Developer options** and **USB debugging**, then connect via USB.

6. **Firebase (optional for auth)**  
   - Place `google-services.json` in **`android/app/`** (already done if you ran prep).  
   - Ensure the `package_name` inside `google-services.json` matches `app.json` → `expo.android.package` (e.g. `com.byapar.byapar`).  
   - Add `.env` with `EXPO_PUBLIC_FIREBASE_*` if you use Firebase auth.

---

## Command to build and run

From the project root:

```bash
npm run android
```

This runs **`expo run:android`**, which:

- Uses your existing **`android/`** folder (no prebuild step unless you run it).
- Compiles the native app (Gradle).
- Installs the **development build** on the connected emulator or device.
- Starts Metro so JS updates work.

**First run** can take several minutes (downloads Gradle, builds native code). Later runs are faster.

---

## After the build is installed

1. Start the dev server (if not already running):
   ```bash
   npm run start
   ```
2. In the terminal, press **`a`** to open the app on Android.  
   It will launch the **development build** you installed with `npm run android`, not Expo Go.

---

## Troubleshooting

- **“SDK location not found”**  
  Create `android/local.properties` with:
  ```properties
  sdk.dir=/path/to/your/Android/sdk
  ```
  (e.g. `sdk.dir=/Users/yourname/Library/Android/sdk` on macOS.)

- **“No connected devices”**  
  - Emulator: start it from Android Studio (Device Manager → Play).  
  - Device: enable USB debugging and run `adb devices`.

- **Gradle / build errors**  
  - Ensure JDK 17 is in use: `java -version`.  
  - In Android Studio: **File → Sync Project with Gradle Files** for the `android` folder.

- **Firebase / Turso errors at runtime**  
  - Ensure `android/app/google-services.json` exists.  
  - For Turso, set `EXPO_PUBLIC_TURSO_*` in `.env` if you use sync.

---

## Summary

| Goal                         | Command          |
|-----------------------------|------------------|
| Build and install native app | `npm run android` |
| Start Metro and open on Android | `npm run start` then press **`a`** |
