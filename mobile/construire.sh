#!/usr/bin/env bash
# Construit l'appli Android à partir de l'app web (racine du dépôt).
# Besoin : Node, Java 21, le SDK Android (ANDROID_HOME) et la clé de signature (jamais dans le dépôt) :
#   export SAFFRICA_KEYSTORE=/chemin/saffrica.jks SAFFRICA_KEYSTORE_PASS=...
# Résultat : mobile/android/app/build/outputs/apk/release/app-release.apk (à installer)
#            mobile/android/app/build/outputs/bundle/release/app-release.aab (pour Google Play)
set -euo pipefail
cd "$(dirname "$0")"
[ -d node_modules ] || npm ci
npm run sync
cd android
./gradlew --no-daemon assembleRelease bundleRelease
