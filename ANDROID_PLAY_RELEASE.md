# Pulse Android Play Release (Capacitor)

This project is prepared as a Capacitor Android app with:
- App name: `Pulse`
- App ID / package: `com.pulsemessenger.chat`
- Web build dir: `build`

## 1) Build web assets

```bash
npm run build:webapp
npx cap sync android
```

## 2) Open Android project

```bash
npx cap open android
```

## 3) Verify Android release config

Check:
- `android/app/build.gradle`
  - `applicationId "com.pulsemessenger.chat"`
  - `versionCode` increments every Play upload
  - `versionName` matches release version
- `android/variables.gradle`
  - `targetSdkVersion` current (now 36)

## 4) Firebase for Android (if using FCM in app)

If push notifications are required on Android:
- Download `google-services.json` from Firebase project settings (Android app `com.pulse.app`)
- Place it at:
  - `android/app/google-services.json`

Do not commit it unless your team policy explicitly allows that.

## 5) Generate signed App Bundle (.aab) in Android Studio

Android Studio:
1. `Build`
2. `Generate Signed Bundle / APK`
3. `Android App Bundle`
4. Choose `release`
5. Select/create keystore
6. Finish build

Expected output path (typical):
- `android/app/release/app-release.aab`
- or `android/app/build/outputs/bundle/release/app-release.aab`

## 6) Preferred: GitHub Actions release build

Use the **Build Android Release AAB** workflow in GitHub:

1. Open the repository on GitHub and select `Actions`.
2. Select `Build Android Release AAB` and choose `Run workflow`.
3. After a successful run, download `pulse-release-aab-<runnummer>` from the
   workflow's `Artifacts` section.

Before the first run, create these repository secrets under
`Settings` -> `Secrets and variables` -> `Actions`:

- `PULSE_RELEASE_KEYSTORE_BASE64`: Base64-encoded Play signing keystore.
- `PULSE_RELEASE_STORE_PASSWORD`: Keystore password.
- `PULSE_RELEASE_KEY_ALIAS`: Key alias.
- `PULSE_RELEASE_KEY_PASSWORD`: Key password.

The workflow reconstructs the key only on GitHub's temporary runner, builds a
signed AAB, uploads it as an artifact for 30 days, and removes the temporary
signing files afterward. It does not upload to Google Play automatically.

### Verplichte commitcontrole vóór elke AAB

Een AAB mag pas worden gestart nadat de bedoelde wijzigingen aantoonbaar in
`main` staan. Dit voorkomt dat een release-omschrijving een wijziging noemt die
niet in het geïnstalleerde artefact zit.

1. Controleer de werkboom: `git status --short` moet leeg zijn.
2. Commit alle bedoelde wijzigingen en push ze naar `origin/main`.
3. Noteer de exacte commit-ID met `git rev-parse HEAD`.
4. Verhoog voor **elke** Play-upload de `versionCode`; een gebruikte code mag
   nooit opnieuw worden gebruikt.
5. Start de GitHub-workflow pas daarna vanaf `main` en controleer in de run dat
   de weergegeven commit-ID gelijk is aan stap 3.
6. Controleer na installatie op een echt apparaat juist de gewijzigde schermen
   én de weergegeven appversie.

Een wijziging die na stap 3 lokaal blijft staan, hoort expliciet niet bij die
AAB en mag niet in de release-omschrijving worden opgenomen.

## 7) Optional local terminal build (after signing config is set)

```bash
cd android
GRADLE_USER_HOME=../.gradle-android ./gradlew :app:bundleRelease
```

Set `PULSE_NATIVE_UPDATE_PUBLIC_KEY` only when the separately signed native
web-update channel is part of the release. An empty value disables that channel
and does not disable Google Play updates. Record this as an explicit release
decision; never generate a replacement key during a release build.

Record the AAB hash and a Bundletool per-device size measurement in
`E2EE_RELEASE_DISTRIBUTION_AUDIT.md` before upload.

Verify that the version-bound notice inventory still matches the source:

```bash
npm run generate:android-release-notices
npm run verify:android-release-notices
```

The generation step resolves `releaseRuntimeClasspath` and records every
component, version, POM hash, inherited license source, and license metadata.
Review the generated snapshot before changing its hash in the release manifest.

The final upload gate must also pass. It intentionally fails while any legal,
notice, source-publication, signing, or security-review blocker remains:

```bash
npm run verify:android-release-distribution
```

## 8) Google Play Console Internal Testing checklist

For the explicitly unreviewed E2EE evaluation build, use:

```bash
npm run android:build:e2ee-internal-play
```

This produces the same-package `versionCode 90` build named
`1.0.34-internal-e2ee`. It enables the E2EE runtime, group Sender Keys and
call-identity binding for internal testing, but does not claim an
independent review. Upload it only to **Internal testing**. Do not promote this
artifact to closed, open, or production tracks. A later production candidate
must be rebuilt through `android:build:e2ee-pilot`, including the independent
review and release-distribution gates.

The internal build always starts from its embedded web assets and disables
signed web updates. This prevents an older production web bundle retained from
versionCode 84 or earlier from silently disabling the E2EE test runtime.

The release gate also verifies that R8 preserves both WebRTC's `org.webrtc`
surface and the `org.jni_zero` bootstrap classes. VersionCode 87 retained only
the former; on a real incoming call `JNI_OnLoad` could not find
`org.jni_zero.JniInit` and terminated the whole app process. VersionCode 88 is
the first internal artifact containing this corrected native bridge retention.

The same physical-device investigation found that a cached Signal session could
fail locally with `e2ee_encrypt_failed` before the backend send. VersionCode 88
refreshes the authoritative device bundles once, rebuilds only sessions whose
opaque device ID, Signal device ID and identity version are unchanged, and
continues to reject identity changes fail-closed. Unknown internal error codes
are no longer shown verbatim in the chat UI.

VersionCode 89 additionally selects v2 per conversation instead of per account.
Only `v2_pending` and `v2_required` conversations enter the v2 endpoints;
legacy conversations keep their existing transport, while `v2_required` never
falls back. Tapping a call button while a native call session already exists now
reopens that session so the user can inspect or end it instead of becoming stuck
behind `call_already_active`.

The two-device Play test of versionCode 89 showed that an otherwise valid first
call could fail with `e2ee_call_identity_untrusted` when no chat session had yet
stored the peer identity locally. VersionCode 90 pins a missing identity only
after Railway has matched the signed envelope to the sender's active registered
v2 device. The signature, opaque device ID, Signal device ID and identity version
are all checked; an existing different identity remains blocked fail-closed.
VersionCode 90 also clears terminal foreground-call ownership idempotently so a
failed or ended call cannot cause later incoming calls to be ignored as duplicates.

- App details:
  - App name
  - Short description
  - Full description
- Store listing assets:
  - 512x512 icon
  - Feature graphic
  - Phone screenshots
- Policy/compliance:
  - Privacy policy URL
  - Data safety form
  - Content rating questionnaire
  - Target audience and ads declaration
- Testing:
  - Create Internal testing track
  - Upload `.aab`
  - Add tester emails/group
  - Publish to Internal testing

## 9) Pre-upload sanity checks

- API base URLs are HTTPS in production
- No localhost URLs used in production runtime
- Compare Play's estimated download size with versionCode 81 before publishing.
  Investigate the native `libsignal` and WebRTC payload per ABI and exclude
  unsupported or unnecessary ABIs from the release bundle. Do not accept a
  significant size increase without recording the cause and target-device
  coverage impact.
- native web-update channel is either deliberately disabled or uses the
  established `PULSE_NATIVE_UPDATE_PUBLIC_KEY`
- Login/chat/call/video smoke-tested on real Android device
- `versionCode` incremented vs previous Play upload
- Exact Corresponding Source tag and third-party notices are published
- `npm run verify:android-release-distribution` succeeds
