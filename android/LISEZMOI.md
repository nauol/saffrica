# Saffrica pour Android

Appli Android de Saffrica : une « Trusted Web Activity » (TWA). Elle ouvre le site
https://nauol.github.io/saffrica/ en plein écran avec Chrome. L'app web continue d'exister ;
l'appli Android affiche toujours la dernière version du site (pas besoin de republier l'appli
quand le site change). Connexion Google, hors ligne, observations : comme sur le site.

- Identifiant : `io.github.nauol.saffrica` · version 1.0 (versionCode 1)
- Bibliothèque : `com.google.androidbrowserhelper:androidbrowserhelper:2.8.0`
- Téléchargement direct de l'APK : https://nauol.github.io/saffrica/telecharger/saffrica.apk

## Construire
```
export ANDROID_HOME=~/android-sdk            # SDK : platforms;android-36, build-tools;36.0.0
export SAFFRICA_KEYSTORE=/chemin/saffrica.jks SAFFRICA_KEYSTORE_PASS=...   # jamais dans le dépôt
./gradlew assembleRelease bundleRelease       # APK : app/build/outputs/apk/release, AAB (Google Play) : app/build/outputs/bundle/release
```
Pour une nouvelle version de l'appli : augmenter `versionCode` et `versionName` dans `app/build.gradle`.

## Clé de signature
Fichier `saffrica.jks` (alias `saffrica`) et mot de passe : gardés par le propriétaire, **jamais dans le dépôt**.
Empreinte SHA-256 : `25:BF:50:79:3A:A3:AA:F5:48:7F:FB:21:55:C8:29:DC:5D:CF:ED:46:D9:64:BB:DE:C7:5C:0C:65:F9:69:DE:55`.
Sans ce fichier, impossible de publier une mise à jour de l'APK déjà installé.

## Enlever la barre d'adresse
Tant que le site ne déclare pas l'appli, Chrome affiche une petite barre d'adresse en haut.
Il faut publier `assetlinks.json` (ce dossier) à l'adresse
`https://nauol.github.io/.well-known/assetlinks.json`, donc dans un dépôt GitHub nommé `nauol.github.io`
(avec un fichier vide `.nojekyll`, sinon GitHub Pages ignore le dossier `.well-known`).
Sur Google Play avec « Play App Signing », ajouter aussi l'empreinte de la clé de Google dans ce fichier.
