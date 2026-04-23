# Native Android Build - Changes Summary

## What was removed (Web SDK packages)

- ❌ `firebase` (web SDK)
- ❌ `react-native-web` 
- ❌ `react-dom`
- ❌ `expo-firebase-recaptcha` (web-only, incompatible with newer Gradle)

## What's now being used (Native Android modules)

- ✅ `@react-native-firebase/app` - Core Firebase native module
- ✅ `@react-native-firebase/auth` - Native phone authentication
- ✅ `@tursodatabase/sync-react-native` - Native SQLite with Turso sync
- ✅ All other Expo native modules (expo-sqlite, expo-constants, etc.)

## Files changed

### 1. `src/services/firebase.ts`
- **Before**: Used web SDK (`firebase/app`, `firebase/auth`)
- **After**: Uses native Firebase auth from `@react-native-firebase/auth`
- No more `firebaseConfig` needed - uses `google-services.json` automatically

### 2. `src/services/authService.ts`
- **Before**: Used web SDK phone auth with reCAPTCHA verifier
- **After**: Uses native Firebase phone auth (no reCAPTCHA needed on native)
- Methods simplified: `signInWithPhoneNumber()` no longer needs `ApplicationVerifier` parameter

### 3. `src/screens/CreateAccountScreen.tsx`
- **Before**: Imported and used `FirebaseRecaptchaVerifierModal`, `ApplicationVerifier` from web SDK
- **After**: Direct native phone auth call - Android automatically handles verification challenge
- Removed all reCAPTCHA modal code

### 4. `android/app/build.gradle`
- Changed `applicationId` from `com.byaparexpo` to `com.byapar.byapar`
- Changed `namespace` from `com.byaparexpo` to `com.byapar.byapar`

### 5. `android/app/google-services.json` + root `google-services.json`
- Fixed `package_name` from `com.byabar.byapar` → `com.byapar.byapar` to match app ID

### 6. `android/local.properties` (created)
- Added `sdk.dir=/Users/adityagupta/Library/Android/sdk`

### 7. `app.json`
- Confirmed `googleServicesFile` path: `./android/app/google-services.json`
- Package: `com.byapar.byapar`

## Build command

```bash
npm run android
```

This will:
- Build native Android app with all native modules
- Install on connected emulator/device
- Start Metro bundler

## What works now

- ✅ Pure native Android build
- ✅ No web dependencies
- ✅ Firebase native phone auth (no reCAPTCHA modal needed)
- ✅ Turso native SQLite sync
- ✅ All Expo native modules

## Important notes

1. **No Expo Go support** - This is a development build only. Expo Go doesn't include native Firebase or Turso modules.

2. **Package name alignment**:
   - `app.json`: `com.byapar.byapar`
   - `android/app/build.gradle`: `com.byapar.byapar`
   - `google-services.json`: `com.byapar.byapar`
   
   All three must match for Firebase to work.

3. **Phone auth on native**:
   - Android automatically shows the SMS verification prompt
   - No reCAPTCHA needed (Google Play Services handles it)
   - Works seamlessly on real devices and emulators with Play Services

4. **First build takes time** - Gradle downloads dependencies and compiles native code. Subsequent builds are much faster.
