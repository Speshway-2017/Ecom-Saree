# Google Play Store Release & Version Policy

## 1. Version Policy

The app uses Semantic Versioning paired with a monotonically increasing Android `versionCode` in `pubspec.yaml`:

```yaml
version: MAJOR.MINOR.PATCH+BUILD
```

- **`MAJOR` (`X.0.0`)**: Breaking architectural changes, major redesigns, or incompatible API changes.
- **`MINOR` (`1.X.0`)**: New user-facing features or significant store enhancements (backwards-compatible).
- **`PATCH` (`1.0.X`)**: Bug fixes, security patches, and minor UI refinements.
- **`BUILD` (`+N` → Android `versionCode`)**: **Must strictly increase by at least `+1` for every `.aab` uploaded to Google Play Console** (including Internal Testing, Closed Testing, Open Testing, and Production). Google Play rejects any upload whose `versionCode` is less than or equal to a previously uploaded build.

### Release Track & Hotfix Rules
1. **Initial Launch**: `1.0.0+1` → Internal Testing → Closed Testing → Production.
2. **Pre-release Testing**: Always test new `versionCode`s on **Internal Testing** before promoting to Production.
3. **Hotfixes**: Increment `PATCH` and `BUILD` (e.g., `1.0.0+1` → `1.0.1+2`). Never reuse a `versionCode`.
4. **Backend Compatibility**: Keep backend `/api/*` endpoints backwards-compatible for at least one previous `MINOR` release while users update.

---

## 2. First-Time Play Store Checklist

### A. Package ID & Firebase Alignment
- `mobile/android/app/build.gradle.kts` (`applicationId`) and `mobile/android/app/google-services.json` (`package_name`) are currently set to **`com.speshway.saree`**.
- **Important**: Your Play Console app's **Package name** must match `applicationId` and `google-services.json` **exactly**:
  - Either use `com.speshway.saree` in Play Console, **or**
  - Register `com.speshway.sareeelegance` in Firebase Console (`savitri-sarees`), replace `mobile/android/app/google-services.json`, and update `applicationId` in `mobile/android/app/build.gradle.kts`.

### B. Release Keystore & Signing
1. Generate an upload keystore (keep it safe and backed up—never commit it to Git):
   ```powershell
   keytool -genkey -v -keystore mobile\android\app\upload-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
   ```
2. Copy `mobile/android/key.properties.example` to `mobile/android/key.properties` and fill in your passwords/alias.
3. Enable **Play App Signing** in Google Play Console when uploading your first `.aab`.

### C. Build Production App Bundle (`.aab`)
Always pass your HTTPS production API URL via `--dart-define`:
```powershell
cd mobile
flutter pub get
flutter build appbundle --release --dart-define=API_BASE_URL=https://YOUR_PRODUCTION_BACKEND_URL
```
Output file: `mobile/build/app/outputs/bundle/release/app-release.aab`

### D. Play Console Store Listing & Compliance
- **Target SDK**: Configured to **API 35 (Android 15)** (`targetSdk = 35`, `compileSdk = 35`).
- **Network & Backup Security**: `usesCleartextTraffic="false"` (HTTPS-only), `allowBackup="false"`, and R8/ProGuard enabled.
- **App Icon**: `512 × 512 px` PNG (32-bit, no alpha).
- **Feature Graphic**: `1024 × 500 px` PNG/JPG.
- **Screenshots**: At least 2 phone screenshots (16:9 or 9:16, min 320px, max 3840px).
- **Privacy Policy URL**: Public HTTPS link to your privacy policy (e.g., `https://saree.speshway.site/pages/privacy-policy`).
- **Data Safety Form**: Declare collection of Name, Email, Shipping Address, Phone Number, Order/Purchase History (Razorpay), and Device/Push Tokens (Firebase Cloud Messaging), all encrypted in transit (HTTPS).
- **App Access**: Provide a demo user email/password if reviewers need to test checkout/account screens.
