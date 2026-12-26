set -x
mkdir -p out
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb install -r android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb logcat -c
adb shell am instrument -w -e class be.electricianpro.app.WidgetTest,be.electricianpro.app.FolderTest be.electricianpro.app.test/androidx.test.runner.AndroidJUnitRunner | tee out/result.txt
adb logcat -d > out/logcat.txt
adb pull /sdcard/Android/data/be.electricianpro.app/files/widget.png out/ || true
adb pull /sdcard/Android/data/be.electricianpro.app/files/before.png out/ || true
grep -E "WidgetTest|AppWidgetHostView|RemoteViews|AndroidRuntime" out/logcat.txt | head -150
grep -q "^OK (" out/result.txt
