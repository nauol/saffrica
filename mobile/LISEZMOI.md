# Saffrica pour Android (Capacitor)

Vraie appli Android : les fichiers de l'app web (`index.html`, `donnees.js`, `images.js`…) sont **copiés dans l'appli**
(`copier-web.js` → `www/` → `npx cap sync`). Elle marche sans réseau comme le site, sans barre d'adresse.
L'app web (https://nauol.github.io/saffrica) continue d'exister : c'est la source. Après un changement du site,
reconstruire l'appli (`./construire.sh`) et augmenter `versionCode` / `versionName` dans `android/app/build.gradle`.

- Identifiant : `io.github.nauol.saffrica` · Capacitor 8.6.2 · compileSdk/targetSdk 36, minSdk 24
- `server.hostname = nauol.github.io` (capacitor.config.json) : l'appli a la même origine que le site,
  donc les relais Cloudflare (photo, observations, comptes) l'acceptent sans changement.
- Connexion Google : module `@capgo/capacitor-social-login` 8.7.11 (Credential Manager). Le jeton a pour audience
  l'ID client **web** (comme le site) ; il faut en plus un client OAuth **Android** dans Google Cloud
  (projet « Saffrica ») avec le nom de paquet et l'empreinte **SHA-1** de la clé de signature :
  `82:0E:82:BE:72:80:EE:C2:8D:31:07:4F:8F:11:3F:65:69:0B:3C:C4`
  (et, sur Google Play, celle de la clé « Play App Signing »).
- Photo : `index.html` demande « Prendre une photo » / « Choisir dans la galerie » (`pickPhoto`, seulement dans l'appli).
- Pas de service worker dans l'appli (les fichiers y sont déjà).
- Permissions : Internet, appareil photo, position.

## Construire
```
export ANDROID_HOME=~/android-sdk     # platforms;android-36, build-tools;36.0.0, Java 21
export SAFFRICA_KEYSTORE=/chemin/saffrica.jks SAFFRICA_KEYSTORE_PASS=...   # jamais dans le dépôt
./construire.sh
```
APK : `android/app/build/outputs/apk/release/app-release.apk` · AAB (Google Play) : `android/app/build/outputs/bundle/release/app-release.aab`.
