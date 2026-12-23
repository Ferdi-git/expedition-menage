#!/bin/sh
# Fabrique expedition-widgets.apk, sans Android Studio.
# Il faut : java 17 ou plus, et « apt install aapt apksigner zipalign ». Les autres outils sont téléchargés dans $OUTILS.
# La clé ($CLE, $MDP) n'est pas dans ce dépôt : sans la même clé, le téléphone refuse la mise à jour.
set -e
cd "$(dirname "$0")"
OUTILS=${OUTILS:-/tmp/expedition-outils}; T=${T:-/tmp/expedition-apk}
mkdir -p "$OUTILS"; rm -rf "$T"; mkdir -p "$T/java" "$T/classes" "$T/dex"
R8=$OUTILS/r8.jar; ANDROID=$OUTILS/android-14.jar
[ -f "$R8" ] || curl -fsS -o "$R8" https://storage.googleapis.com/r8-releases/raw/8.9.35/r8.jar
[ -f "$ANDROID" ] || curl -fsS -o "$ANDROID" https://maven-central.storage-download.googleapis.com/maven2/org/robolectric/android-all/14-robolectric-10818077/android-all-14-robolectric-10818077.jar
aapt2 compile --dir res -o "$T/res.zip"
aapt2 link -I "$ANDROID" --manifest AndroidManifest.xml -A assets --java "$T/java" -o "$T/brut.apk" "$T/res.zip"
javac -Xlint:-options -Xlint:deprecation -source 11 -target 11 -encoding UTF-8 -classpath "$ANDROID" -d "$T/classes" $(find java "$T/java" -name '*.java')
[ "$1" = classes ] && exit 0
java -cp "$R8" com.android.tools.r8.D8 --release --min-api 26 --lib "$ANDROID" --output "$T/dex" $(find "$T/classes" -name '*.class')
(cd "$T/dex" && zip -q ../brut.apk classes.dex)
zipalign -f 4 "$T/brut.apk" "$T/aligne.apk"
apksigner sign --ks "$CLE" --ks-pass "env:MDP" --out "$T/expedition-widgets.apk" "$T/aligne.apk"
apksigner verify --print-certs "$T/expedition-widgets.apk"
ls -l "$T/expedition-widgets.apk"
