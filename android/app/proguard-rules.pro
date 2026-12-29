# H7SKER ProGuard / R8 Rules
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,JavascriptInterface

# Capacitor WebView & JS Bridges
-keep class com.getcapacitor.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
}
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }

# Biometric / Fingerprint
-keep class androidx.biometric.** { *; }

# Preserve custom local .jar / .aar libs
-keep class com.h7sker.wallet.** { *; }
-dontwarn com.google.firebase.**
-dontwarn org.apache.cordova.**
