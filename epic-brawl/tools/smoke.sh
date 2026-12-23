#!/usr/bin/env bash
# 에뮬레이터에 APK를 설치하고, 첫 화면·광고 SDK·대전 시작이 실제로 되는지 확인
set -euo pipefail
APK=$1; PKG=com.dgtraffic.epicbrawl; IMG='system-images;android-35;google_apis;x86_64'
export ANDROID_AVD_HOME=$HOME/.android/avd
export PATH=$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH
mkdir -p smoke "$ANDROID_AVD_HOME"
fail() { echo "::error::$1"; tail -30 smoke/emulator.log; grep -E "Capacitor|chromium|Ads *:|UserMessagingPlatform|FATAL|광고" smoke/logcat.txt 2>/dev/null | grep -v uiautomator | tail -60; exit 1; }
# 로그캣 형식: 날짜 시각 PID TID 등급 태그: 내용
app_errors() { grep -E "AndroidRuntime: Process: $PKG|^[^ ]+ [^ ]+ +$2 .*(FATAL EXCEPTION|Uncaught)" "$1"; }
sudo chmod 666 /dev/kvm
(yes 2>/dev/null || true) | sdkmanager --install "$IMG" emulator platform-tools >/dev/null
echo no | avdmanager create avd -n t -k "$IMG" -d pixel_6 --force
emulator -avd t -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect >smoke/emulator.log 2>&1 &
EMU=$!
for i in $(seq 1 120); do
  kill -0 $EMU 2>/dev/null || fail '에뮬레이터가 종료됨'
  [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break
  [ "$i" = 120 ] && fail '에뮬레이터 부팅 시간 초과'
  sleep 3
done
echo '부팅 완료'
adb install "$APK"
adb logcat -c
adb shell am start -W -n $PKG/.MainActivity
dump() { adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1 || true; adb exec-out cat /sdcard/u.xml 2>/dev/null | sed 's/<node/\n<node/g' > smoke/ui.xml || true; }
wait_text() { for _ in $(seq 1 20); do dump; if grep -q "$1" smoke/ui.xml; then echo "화면 확인: $1"; return 0; fi; sleep 2; done
  adb logcat -d > smoke/logcat.txt; grep -oE '(text|content-desc)="[^"]+"' smoke/ui.xml | head -40; fail "화면에 '$1' 이(가) 없음"; }
tap() { local b; b=$(grep "$1" smoke/ui.xml | tail -1 | grep -oE 'bounds="[^"]+"' | grep -oE '[0-9]+' | tr '\n' ' '); set -- $b; adb shell input tap $((($1 + $3) / 2)) $((($2 + $4) / 2)); }
wait_text '컴퓨터와 대전'
PID=$(adb shell pidof $PKG | tr -d '\r') || fail '앱이 실행되지 않음'
adb exec-out screencap -p > smoke/1-home.png
tap '상점' # 광고가 준비되기 전에 열어도 버튼이 나중에 나타나야 함
wait_text '광고 보고 금 30 받기'
adb exec-out screencap -p > smoke/2-shop.png
adb shell input keyevent BACK
wait_text '컴퓨터와 대전'; tap '캐릭터 육성'
wait_text '대전에서 번 금으로 강화'
adb exec-out screencap -p > smoke/2-grow.png
adb shell input keyevent BACK
wait_text '컴퓨터와 대전'; tap '컴퓨터와 대전'
wait_text '3인전'; tap '3인전'
wait_text '난이도'; tap '쉬움'
wait_text '처음 오셨네요'
adb exec-out screencap -p > smoke/3-game.png
adb logcat -d > smoke/logcat.txt
# 시스템이나 다른 앱의 오류는 빼고 우리 앱만 확인: 재시작 여부, 강제 종료, 화면(JS) 오류
NOW=$(adb shell pidof $PKG | tr -d '\r') || fail '앱이 종료됨'
[ "$NOW" = "$PID" ] || fail "앱이 도중에 다시 시작됨 ($PID → $NOW)"
if app_errors smoke/logcat.txt "$PID"; then fail '실행 오류 발견'; fi
echo '실행 확인 완료'
adb emu kill || true
