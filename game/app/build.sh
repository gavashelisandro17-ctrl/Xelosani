#!/bin/sh
# Android აპის აწყობა: app/ThreeRealms.apk
#   REALMS_KEY=/გზა/three-realms.p12 app/build.sh
# Android Studio და Gradle არ სჭირდება. Ubuntu-ზე ყველაფერი ერთი ბრძანებით დგება:
#   apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 default-jdk-headless
# გასაღები: განახლებას ტელეფონი მხოლოდ მაშინ მიიღებს, როცა იმავე გასაღებით არის ხელმოწერილი, ამიტომ ახალი აქ თავისით არასოდეს იქმნება.
# ფაილი საიდუმლოა და გიტში არ იდება. პაროლი საიდუმლო არ არის: three-realms. პირველად ასე შეიქმნა:
#   keytool -genkeypair -keystore three-realms.p12 -storetype PKCS12 -storepass three-realms -alias realms -keyalg RSA -keysize 3072 -validity 20000 -dname "CN=Three Realms"
set -eu
cd "$(dirname "$0")"
unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS
KEY=${REALMS_KEY:-}
[ -f "$KEY" ] || { echo "REALMS_KEY უნდა მიუთითებდეს ხელმოწერის გასაღებს (.p12). რატომ, იხ. ამ ფაილის თავში." >&2; exit 1; }
SDK=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
[ -f "$SDK" ] || { echo "არ არის $SDK. დააყენე android-sdk-platform-23 ან მიუთითე ANDROID_JAR." >&2; exit 1; }
B=$(mktemp -d)
trap 'rm -rf "$B"' EXIT
mkdir -p "$B/gen" "$B/cls" "$B/assets/www"

# თამაში ისეთივე, როგორიც ბრაუზერშია
if command -v node >/dev/null; then node stamp.js; fi
cp -r ../index.html ../manifest.webmanifest ../css ../fonts ../icons ../js "$B/assets/www/"
# resources.arsc შეუკუმშავი უნდა იყოს: Android 11-დან სხვანაირი აპი არ დგება
aapt package -f -0 arsc -M AndroidManifest.xml -S res -A "$B/assets" -I "$SDK" -J "$B/gen" -F "$B/a.apk"
find src stub "$B/gen" -name '*.java' >"$B/list"
javac -nowarn -Xlint:-options --release 8 -encoding UTF-8 -cp "$SDK" -d "$B/cls" "@$B/list"
# stub მხოლოდ კომპილაციას სჭირდება: ნამდვილი კლასი ტელეფონშია
rm -rf "$B/cls/android"
dalvik-exchange --dex --min-sdk-version=24 --output="$B/classes.dex" "$B/cls"
(cd "$B" && aapt add a.apk classes.dex >/dev/null)
zipalign -f -p 4 "$B/a.apk" "$B/b.apk"
apksigner sign --ks "$KEY" --ks-key-alias realms --ks-pass pass:three-realms --min-sdk-version 24 --out "$B/c.apk" "$B/b.apk"
apksigner verify --min-sdk-version 24 "$B/c.apk"
mv "$B/c.apk" ThreeRealms.apk
echo "მზადაა: $(pwd)/ThreeRealms.apk ($(wc -c <ThreeRealms.apk) ბაიტი)"
