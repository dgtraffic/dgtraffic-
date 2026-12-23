#!/usr/bin/env bash
# 에뮬레이터에 APK를 설치하고, 앱이 뜨고 웹 화면과 광고 SDK가 오류 없이 도는지 확인
set -euo pipefail
APK=$1; PKG=com.dgtraffic.epicbrawl; IMG='system-images;android-35;google_apis;x86_64'
export PATH=$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH
mkdir -p smoke
sudo chmod 666 /dev/kvm
(yes || true) | sdkmanager --install "$IMG" emulator platform-tools >/dev/null
echo no | avdmanager create avd -n t -k "$IMG" -d pixel_6 --force
emulator -avd t -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect >smoke/emulator.log 2>&1 &
timeout 300 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done'
adb install "$APK"
adb logcat -c
adb shell am start -W -n $PKG/.MainActivity
sleep 25
adb exec-out screencap -p > smoke/app.png
adb logcat -d > smoke/logcat.txt
adb shell pidof $PKG
if grep -E "FATAL EXCEPTION|Uncaught|광고 초기화 실패" smoke/logcat.txt; then echo '실행 오류 발견'; exit 1; fi
grep -E "Capacitor|Ads *:" smoke/logcat.txt | tail -30
echo '실행 확인 완료'
