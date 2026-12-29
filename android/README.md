# The Android app

One window that shows the game from files inside the app: `MainActivity.java` is the window, `Store.java` keeps the game files.

- **New versions of the game** arrive by themselves. At the start the app reads `files.json` from the public site and fetches only files that have changed. Each one is checked against its checksum. Nothing has to be built or installed again for a change of the game.
- **A new app** is only needed when something in this folder changes. Raise the number in `version.txt`; older apps then show "New app version" in the main menu.
- **Building** happens on GitHub (`.github/workflows/android.yml`), together with a test on an Android emulator. Look for `unsigned.apk` in the results.
- **Signing** happens on the owner's computer, so the key is never on GitHub: `node tools/sign-apk.mjs unsigned.apk Jodhpur-Block-City.apk key.pem cert.pem`. Phones accept an update only if it was signed with the same key.

To build it yourself: `node tools/site.mjs site`, `node tools/app-files.mjs site`, then `gradle -p android assembleDebug` (needs the Android SDK).
