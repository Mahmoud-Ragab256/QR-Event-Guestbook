# GatherNote for Android and iOS

This Flutter companion uses the same GatherNote server as the website. Sign in with an email and password or create an account, keep photo memories, send notes, share a memory by username or QR, and accept invitations. Event guestbook management opens the website in the system browser, using its own browser session.

## Run

Start the web stack and MongoDB as described in the root README. In this directory run:

    flutter pub get
    flutter run

The Android emulator uses http://10.0.2.2:3000 and the iOS simulator uses http://localhost:3000. On a physical phone, use the server settings in the sign-in screen to enter the website origin reachable from the device. Use a reachable hostname when sharing QR invitations with other devices. Debug Android builds allow local HTTP. Set an HTTPS origin for release builds.

    flutter run --dart-define=GATHERNOTE_URL=https://your-domain.example
    flutter analyze
    flutter test
    flutter build apk --debug

The Android package is generated at build/app/outputs/flutter-apk/app-debug.apk. For iOS use a Mac with Xcode, select your signing team and run flutter build ipa. Configure your own signing credentials before publishing to a store.

Sessions are stored per server using the platform secure storage. Google and Facebook authentication currently belong to the web client.

With a disposable development database and the server running, run `flutter test --dart-define=TEST_URL=http://localhost:3000` to include the two-account API journey.
