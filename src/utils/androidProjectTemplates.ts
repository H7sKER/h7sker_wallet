/**
 * Pure text generators for the downloadable H7SKER Android APK project archive.
 * Contains detailed package.json, full Gradle scaffold, AndroidManifest permissions,
 * signing config, native lib/ support, adaptive icon XML, ProGuard rules, and publish.yml.
 */

export const H7_APP_ID = 'com.h7sker.wallet';
export const H7_APP_NAME = 'H7SKER';
export const H7_VERSION_NAME = '1.0.0';
export const H7_VERSION_CODE = 1;

export interface AndroidProjectSpec {
  path: string;
  content: string;
  executable?: boolean;
}

/** Merge the web app's raw package.json with full Android/Capacitor scripts and metadata. */
export function buildDetailedPackageJson(rawPackageJson: string): string {
  const parsed = JSON.parse(rawPackageJson) as {
    name?: string;
    version?: string;
    type?: string;
    scripts?: Record<string, string>;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };

  const enhanced = {
    name: 'h7sker',
    private: true,
    version: H7_VERSION_NAME,
    description: 'H7SKER — Digital Coin & Legal Wallet Android App (Capacitor + Firebase)',
    author: 'H7SKER',
    license: 'UNLICENSED',
    type: 'module',
    engines: {
      node: '>=20.0.0',
      npm: '>=10.0.0',
    },
    keywords: ['h7sker', 'wallet', 'hhx', 'capacitor', 'android', 'apk', 'firebase'],
    scripts: {
      dev: 'vite --port=3000 --host=0.0.0.0',
      build: 'vite build',
      preview: 'vite preview',
      lint: 'tsc --noEmit',
      clean: 'rm -rf dist android/app/build',
      'cap:sync': 'npx cap sync android',
      'cap:add:android': 'npx cap add android',
      'cap:open:android': 'npx cap open android',
      'android:debug': 'npm run build && npx cap sync android && cd android && ./gradlew assembleDebug',
      'android:release': 'npm run build && npx cap sync android && cd android && ./gradlew assembleRelease',
      'android:bundle': 'npm run build && npx cap sync android && cd android && ./gradlew bundleRelease',
      'apk:verify': 'unzip -l android/app/build/outputs/apk/release/app-release.apk',
    },
    dependencies: {
      ...(parsed.dependencies ?? {}),
      '@capacitor-firebase/authentication': '^9.0.0',
      '@capacitor/android': '^9.0.0',
      '@capacitor/app': '^9.0.0',
      '@capacitor/core': '^9.0.0',
      '@capacitor/haptics': '^9.0.0',
      '@capacitor/splash-screen': '^9.0.0',
      '@capacitor/status-bar': '^9.0.0',
    },
    devDependencies: {
      ...(parsed.devDependencies ?? {}),
      '@capacitor/cli': '^9.0.0',
    },
  };

  return JSON.stringify(enhanced, null, 2) + '\n';
}

export const CAPACITOR_CONFIG_JSON = `{
  "appId": "${H7_APP_ID}",
  "appName": "${H7_APP_NAME}",
  "webDir": "dist",
  "bundledWebRuntime": false,
  "backgroundColor": "#000000",
  "server": {
    "androidScheme": "https",
    "cleartext": false
  },
  "android": {
    "backgroundColor": "#000000",
    "allowMixedContent": false,
    "captureInput": true,
    "webContentsDebuggingEnabled": false,
    "buildOptions": {
      "releaseType": "APK"
    }
  },
  "plugins": {
    "FirebaseAuthentication": {
      "providers": ["google.com"],
      "skipNativeAuth": true
    },
    "SplashScreen": {
      "launchShowDuration": 1200,
      "backgroundColor": "#000000",
      "androidSplashResourceName": "splash",
      "androidScaleType": "CENTER_CROP",
      "showSpinner": false
    },
    "StatusBar": {
      "style": "DARK",
      "backgroundColor": "#000000",
      "overlaysWebView": false
    },
    "Haptics": {
      "enabled": true
    }
  }
}
`;

export const ANDROID_BUILD_GRADLE = `// Top-level build file for H7SKER Android APK
buildscript {
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath 'com.android.tools.build:gradle:9.4.1'
        classpath 'com.google.gms:google-services:4.5.0'
    }
}

apply from: "variables.gradle"

allprojects {
    repositories {
        google()
        mavenCentral()
        flatDir {
            dirs "../capacitor-cordova-android-plugins/src/main/libs", "libs"
        }
    }
}

task clean(type: Delete) {
    delete rootProject.buildDir
}
`;

export const ANDROID_SETTINGS_GRADLE = `rootProject.name = "${H7_APP_NAME}"
include ':app'

def capSettings = file('capacitor.settings.gradle')
if (capSettings.exists()) {
    apply from: capSettings
}
`;

export const ANDROID_GRADLE_PROPERTIES = `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.enableJetifier=true
android.nonTransitiveRClass=true
`;

export const ANDROID_VARIABLES_GRADLE = `ext {
    minSdkVersion = 26
    compileSdkVersion = 36
    targetSdkVersion = 36
    androidxActivityVersion = '1.13.0'
    androidxAppCompatVersion = '1.8.0'
    androidxCoordinatorLayoutVersion = '1.3.0'
    androidxCoreVersion = '1.19.1'
    androidxFragmentVersion = '1.9.1'
    androidxBiometricVersion = '1.1.0'
    coreSplashScreenVersion = '1.2.0'
    androidxWebkitVersion = '1.17.1'
    junitVersion = '4.13.2'
    androidxJunitVersion = '1.3.0'
    androidxEspressoCoreVersion = '3.7.0'
    cordovaAndroidVersion = '15.1.0'
    androidxWindowVersion = '1.5.1'
    rgcfaIncludeGoogle = true
}
`;

export const GRADLE_WRAPPER_PROPERTIES = `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-9.8.2-all.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`;

export const ANDROID_APP_BUILD_GRADLE = `apply plugin: 'com.android.application'

def keystorePropsFile = rootProject.file("keystore.properties")
def keystoreProps = new Properties()
if (keystorePropsFile.exists()) {
    keystoreProps.load(new FileInputStream(keystorePropsFile))
}

def envKeystorePath = System.getenv("KEYSTORE_PATH") ?: keystoreProps["storeFile"]
def envKeystorePass = System.getenv("KEYSTORE_PASSWORD") ?: keystoreProps["storePassword"]
def envKeyAlias = System.getenv("KEY_ALIAS") ?: keystoreProps["keyAlias"]
def envKeyPass = System.getenv("KEY_PASSWORD") ?: keystoreProps["keyPassword"]

android {
    namespace "${H7_APP_ID}"
    compileSdk rootProject.ext.compileSdkVersion

    defaultConfig {
        applicationId "${H7_APP_ID}"
        minSdkVersion rootProject.ext.minSdkVersion
        targetSdkVersion rootProject.ext.targetSdkVersion
        versionCode ${H7_VERSION_CODE}
        versionName "${H7_VERSION_NAME}"
        testInstrumentationRunner "androidx.test.runner.AndroidJUnitRunner"

        ndk {
            abiFilters 'armeabi-v7a', 'arm64-v8a', 'x86_64'
        }

        aaptOptions {
            ignoreAssetsPattern '!.svn:!.git:!.ds_store:!*.scc:.*:!CVS:!thumbs.db:!picasa.ini:!*~'
        }
    }

    sourceSets {
        main {
            jniLibs.srcDirs = ['src/main/jniLibs', 'libs']
        }
    }

    packaging {
        jniLibs {
            // Keep extracted native lib/<abi>/*.so files inside signed APK
            useLegacyPackaging = true
        }
        resources {
            excludes += ['/META-INF/{AL2.0,LGPL2.1}', 'META-INF/DEPENDENCIES']
        }
    }

    signingConfigs {
        release {
            if (envKeystorePath != null && file("../" + envKeystorePath).exists()) {
                storeFile file("../" + envKeystorePath)
                storePassword envKeystorePass
                keyAlias envKeyAlias
                keyPassword envKeyPass
                enableV1Signing true
                enableV2Signing true
                enableV3Signing true
            } else if (envKeystorePath != null && file(envKeystorePath).exists()) {
                storeFile file(envKeystorePath)
                storePassword envKeystorePass
                keyAlias envKeyAlias
                keyPassword envKeyPass
                enableV1Signing true
                enableV2Signing true
                enableV3Signing true
            }
        }
    }

    buildTypes {
        debug {
            minifyEnabled false
            debuggable true
        }
        release {
            minifyEnabled true
            shrinkResources false
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
            if (signingConfigs.release.storeFile != null) {
                signingConfig signingConfigs.release
            } else {
                signingConfig signingConfigs.debug
            }
        }
    }

    compileOptions {
        sourceCompatibility JavaVersion.VERSION_17
        targetCompatibility JavaVersion.VERSION_17
    }
}

repositories {
    flatDir {
        dirs '../capacitor-cordova-android-plugins/src/main/libs', 'libs'
    }
}

dependencies {
    def androidxAppCompatVersion = rootProject.ext.androidxAppCompatVersion
    def androidxCoordinatorLayoutVersion = rootProject.ext.androidxCoordinatorLayoutVersion
    def coreSplashScreenVersion = rootProject.ext.coreSplashScreenVersion
    def androidxBiometricVersion = rootProject.ext.androidxBiometricVersion
    def androidxWebkitVersion = rootProject.ext.androidxWebkitVersion
    def junitVersion = rootProject.ext.junitVersion
    def androidxJunitVersion = rootProject.ext.androidxJunitVersion
    def androidxEspressoCoreVersion = rootProject.ext.androidxEspressoCoreVersion

    // Local custom .jar and .aar libraries
    implementation fileTree(include: ['*.jar', '*.aar'], dir: 'libs')

    implementation "androidx.appcompat:appcompat:$androidxAppCompatVersion"
    implementation "androidx.coordinatorlayout:coordinatorlayout:$androidxCoordinatorLayoutVersion"
    implementation "androidx.core:core-splashscreen:$coreSplashScreenVersion"
    implementation "androidx.biometric:biometric:$androidxBiometricVersion"
    implementation "androidx.webkit:webkit:$androidxWebkitVersion"

    if (findProject(':capacitor-android') != null) {
        implementation project(':capacitor-android')
    }
    if (findProject(':capacitor-cordova-android-plugins') != null) {
        implementation project(':capacitor-cordova-android-plugins')
    }

    testImplementation "junit:junit:$junitVersion"
    androidTestImplementation "androidx.test.ext:junit:$androidxJunitVersion"
    androidTestImplementation "androidx.test.espresso:espresso-core:$androidxEspressoCoreVersion"
}

def capBuildFile = file('capacitor.build.gradle')
if (capBuildFile.exists()) {
    apply from: capBuildFile
}

try {
    def servicesJSON = file('google-services.json')
    if (servicesJSON.exists() && servicesJSON.text) {
        apply plugin: 'com.google.gms.google-services'
    }
} catch (Exception e) {
    logger.info("google-services.json not found; skipping Google Services plugin.")
}
`;

export const ANDROID_MANIFEST_XML = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Core Network & Firebase -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />

    <!-- Biometric / Fingerprint Lock -->
    <uses-permission android:name="android.permission.USE_BIOMETRIC" />
    <uses-permission android:name="android.permission.USE_FINGERPRINT" />

    <!-- Haptics & Notifications -->
    <uses-permission android:name="android.permission.VIBRATE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />

    <!-- Camera (QR Code) & Media / CSV Export -->
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
    <uses-permission
        android:name="android.permission.READ_EXTERNAL_STORAGE"
        android:maxSdkVersion="32" />
    <uses-permission
        android:name="android.permission.WRITE_EXTERNAL_STORAGE"
        android:maxSdkVersion="28" />

    <!-- Optional hardware features so app installs on all Android devices -->
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.fingerprint" android:required="false" />
    <uses-feature android:name="android.hardware.biometrics" android:required="false" />

    <application
        android:allowBackup="false"
        android:extractNativeLibs="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/AppTheme"
        android:usesCleartextTraffic="false">

        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode|navigation|density"
            android:exported="true"
            android:label="@string/title_activity_main"
            android:launchMode="singleTask"
            android:theme="@style/AppTheme.NoActionBarLaunch"
            android:windowSoftInputMode="adjustResize">

            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>

            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="@string/custom_url_scheme" />
            </intent-filter>
        </activity>

        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="\${applicationId}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/file_paths" />
        </provider>
    </application>
</manifest>
`;

export const MAIN_ACTIVITY_JAVA = `package ${H7_APP_ID};

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.util.concurrent.Executor;

public class MainActivity extends BridgeActivity {
    private boolean biometricBridgeAttached = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        if (window != null) {
            WindowCompat.setDecorFitsSystemWindows(window, true);
            window.setStatusBarColor(Color.BLACK);
            window.setNavigationBarColor(Color.BLACK);
            WindowInsetsControllerCompat controller =
                new WindowInsetsControllerCompat(window, window.getDecorView());
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(false);
        }

        View rootView = findViewById(android.R.id.content);
        if (rootView != null) {
            rootView.setBackgroundColor(Color.BLACK);
            ViewCompat.setOnApplyWindowInsetsListener(rootView, (v, insets) -> {
                Insets bars = insets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(rootView);
        }

        attachBiometricBridge();
    }

    @Override
    public void onResume() {
        super.onResume();
        attachBiometricBridge();
    }

    private void attachBiometricBridge() {
        if (biometricBridgeAttached || getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        if (webView != null) {
            webView.setBackgroundColor(Color.BLACK);
            webView.setOverScrollMode(View.OVER_SCROLL_IF_CONTENT_SCROLLS);
            webView.setVerticalScrollBarEnabled(false);
            webView.setHorizontalScrollBarEnabled(false);
            webView.setNestedScrollingEnabled(true);
            webView.setScrollContainer(true);
            webView.addJavascriptInterface(new H7SKERBiometricBridge(), "H7SKERBiometric");
            biometricBridgeAttached = true;
        }
    }

    private void dispatchBiometricResult(final String callbackId, final boolean success, final String message) {
        runOnUiThread(() -> {
            if (getBridge() == null || getBridge().getWebView() == null) return;
            String safeMsg = message == null ? "" : message
                .replace("\\\\", "\\\\\\\\")
                .replace("'", "\\\\'")
                .replace("\\n", " ");
            String js = "window.__h7skerBiometricCallback && window.__h7skerBiometricCallback('"
                + callbackId + "', " + success + ", '" + safeMsg + "');";
            getBridge().getWebView().evaluateJavascript(js, null);
        });
    }

    private class H7SKERBiometricBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            BiometricManager manager = BiometricManager.from(MainActivity.this);
            int result = manager.canAuthenticate(
                BiometricManager.Authenticators.BIOMETRIC_STRONG
                    | BiometricManager.Authenticators.BIOMETRIC_WEAK
            );
            return result == BiometricManager.BIOMETRIC_SUCCESS;
        }

        @JavascriptInterface
        public void authenticate(final String callbackId, final String title, final String subtitle) {
            runOnUiThread(() -> {
                BiometricManager manager = BiometricManager.from(MainActivity.this);
                int status = manager.canAuthenticate(
                    BiometricManager.Authenticators.BIOMETRIC_STRONG
                        | BiometricManager.Authenticators.BIOMETRIC_WEAK
                );
                if (status != BiometricManager.BIOMETRIC_SUCCESS) {
                    dispatchBiometricResult(callbackId, false, "Biometric sensor unavailable or no fingerprint enrolled.");
                    return;
                }
                Executor executor = ContextCompat.getMainExecutor(MainActivity.this);
                BiometricPrompt prompt = new BiometricPrompt(
                    MainActivity.this,
                    executor,
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                            super.onAuthenticationSucceeded(result);
                            dispatchBiometricResult(callbackId, true, "OK");
                        }
                        @Override
                        public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                            super.onAuthenticationError(errorCode, errString);
                            dispatchBiometricResult(callbackId, false, errString.toString());
                        }
                    }
                );
                BiometricPrompt.PromptInfo promptInfo = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title != null && !title.isEmpty() ? title : "Unlock H7SKER")
                    .setSubtitle(subtitle != null && !subtitle.isEmpty() ? subtitle : "Verify with fingerprint or face")
                    .setNegativeButtonText("Use PIN")
                    .build();
                prompt.authenticate(promptInfo);
            });
        }
    }
}
`;

export const PROGUARD_RULES = `# H7SKER ProGuard / R8 Rules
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
`;

export const RES_STRINGS_XML = `<?xml version='1.0' encoding='utf-8'?>
<resources>
    <string name="app_name">${H7_APP_NAME}</string>
    <string name="title_activity_main">${H7_APP_NAME}</string>
    <string name="package_name">${H7_APP_ID}</string>
    <string name="custom_url_scheme">h7sker</string>
</resources>
`;

export const RES_COLORS_XML = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#000000</color>
    <color name="colorPrimaryDark">#000000</color>
    <color name="colorAccent">#FFFFFF</color>
    <color name="ic_launcher_background">#000000</color>
</resources>
`;

export const RES_STYLES_XML = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="colorPrimary">@color/colorPrimary</item>
        <item name="colorPrimaryDark">@color/colorPrimaryDark</item>
        <item name="colorAccent">@color/colorAccent</item>
        <item name="android:windowBackground">@color/colorPrimary</item>
        <item name="android:statusBarColor">@color/colorPrimary</item>
        <item name="android:navigationBarColor">@color/colorPrimary</item>
        <item name="android:windowLightStatusBar">false</item>
        <item name="android:windowLayoutInDisplayCutoutMode">never</item>
        <item name="android:fitsSystemWindows">true</item>
    </style>

    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
        <item name="android:windowBackground">@color/colorPrimary</item>
        <item name="android:statusBarColor">@color/colorPrimary</item>
        <item name="android:navigationBarColor">@color/colorPrimary</item>
        <item name="android:windowLightStatusBar">false</item>
        <item name="android:windowLayoutInDisplayCutoutMode">never</item>
        <item name="android:fitsSystemWindows">true</item>
    </style>

    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:background">@drawable/splash</item>
        <item name="windowSplashScreenBackground">@color/colorPrimary</item>
        <item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher_foreground</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>
</resources>
`;

export const RES_FILE_PATHS_XML = `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <external-path name="my_images" path="." />
    <cache-path name="my_cache_images" path="." />
    <files-path name="my_files" path="." />
</paths>
`;

export const RES_IC_LAUNCHER_BG_XML = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#000000"
        android:pathData="M0,0h108v108h-108z" />
</vector>
`;

export const RES_ADAPTIVE_ICON_XML = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`;

export const ANDROID_LIBS_README = `Place any extra Java/Android .jar or .aar library files inside this folder (android/app/libs/).
Gradle automatically compiles them via:
    implementation fileTree(include: ['*.jar', '*.aar'], dir: 'libs')

Place any native .so libraries inside android/app/src/main/jniLibs/<abi>/ (e.g., arm64-v8a/, armeabi-v7a/).
They are packaged automatically into lib/<abi>/ inside the signed APK (useLegacyPackaging = true).
`;

export const ANDROID_GITIGNORE = `*.iml
.gradle
/local.properties
/.idea
.DS_Store
/build
/captures
.externalNativeBuild
.cxx
*.jks
*.keystore
keystore.properties
app/google-services.json
`;

export const KEYSTORE_PROPERTIES_EXAMPLE = `# Copy to android/keystore.properties for local signed release builds
# (Do NOT commit real passwords or keystores to public repos.)
storeFile=h7sker-release.jks
storePassword=CHANGE_ME
keyAlias=h7sker
keyPassword=CHANGE_ME
`;

export const GITHUB_PUBLISH_YML = `name: Publish H7SKER Signed APK

on:
  push:
    branches: [ main, master ]
    tags: [ 'v*' ]
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build-and-publish-apk:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout source
        uses: actions/checkout@v4

      - name: Setup Node.js 20
        uses: actions/setup-node@v4
        with:
          node-version: 20

      - name: Setup Java 21
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 21

      - name: Setup Android SDK
        uses: android-actions/setup-android@v3
        with:
          packages: platform-tools

      - name: Install Android SDK 36 platform & build-tools
        run: |
          yes | sdkmanager --licenses >/dev/null 2>&1 || true
          sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0"

      - name: Configure Firebase Android app
        env:
          OPTIONAL_GOOGLE_SERVICES_B64: \${{ secrets.GOOGLE_SERVICES_JSON_BASE64 }}
        run: |
          if [ -n "$OPTIONAL_GOOGLE_SERVICES_B64" ]; then
            printf '%s' "$OPTIONAL_GOOGLE_SERVICES_B64" | base64 --decode > android/app/google-services.json
          elif [ -s android/app/google-services.json ]; then
            echo "Using checked-in android/app/google-services.json (no secrets required)."
          else
            echo "::warning::android/app/google-services.json not found — continuing build."
          fi

      - name: Install dependencies
        run: npm install --legacy-peer-deps

      - name: Build web production bundle
        run: npm run build

      - name: Ensure Capacitor Android packages & sync project
        run: |
          if ! node -e "require('@capacitor/core')" >/dev/null 2>&1; then
            npm install --no-save --legacy-peer-deps @capacitor/core@^9.0.0 @capacitor/cli@^9.0.0 @capacitor/android@^9.0.0 @capacitor-firebase/authentication@^9.0.0
          fi
          if [ ! -d "android" ]; then
            npx cap add android
          fi
          npx cap sync android

      - name: Ensure Gradle Wrapper JAR and permissions
        working-directory: android
        run: |
          mkdir -p gradle/wrapper app/libs app/src/main/jniLibs
          if [ ! -s gradle/wrapper/gradle-wrapper.jar ]; then
            curl -sSL -o gradle/wrapper/gradle-wrapper.jar \\
              https://raw.githubusercontent.com/gradle/gradle/v9.8.2/gradle/wrapper/gradle-wrapper.jar
          fi
          chmod +x gradlew

      - name: Auto-Generate Release Signing Keystore (Zero Secrets Required)
        run: |
          KEYSTORE_FILE="android/h7sker-release.jks"
          KS_PASS="H7SKER-AutoSign-2026"
          KS_ALIAS="h7sker"
          if [ ! -s "$KEYSTORE_FILE" ]; then
            keytool -genkeypair -v \\
              -keystore "$KEYSTORE_FILE" \\
              -storetype PKCS12 \\
              -keyalg RSA \\
              -keysize 2048 \\
              -validity 10000 \\
              -alias "$KS_ALIAS" \\
              -storepass "$KS_PASS" \\
              -keypass "$KS_PASS" \\
              -dname "CN=H7SKER Wallet, OU=Mobile, O=H7SKER, L=Lahore, ST=PB, C=PK"
          fi
          echo "KEYSTORE_PATH=h7sker-release.jks" >> $GITHUB_ENV
          echo "KEYSTORE_PASSWORD=$KS_PASS" >> $GITHUB_ENV
          echo "KEY_ALIAS=$KS_ALIAS" >> $GITHUB_ENV
          echo "KEY_PASSWORD=$KS_PASS" >> $GITHUB_ENV
          CERT_INFO="$(keytool -list -v -keystore "$KEYSTORE_FILE" -storepass "$KS_PASS" -alias "$KS_ALIAS")"
          SHA1="$(printf '%s\\n' "$CERT_INFO" | awk -F': ' '/SHA1:/{print $2; exit}' | tr -d '[:space:]')"
          SHA256="$(printf '%s\\n' "$CERT_INFO" | awk -F': ' '/SHA256:/{print $2; exit}' | tr -d '[:space:]')"
          echo "CERT_SHA1=$SHA1" >> $GITHUB_ENV
          echo "CERT_SHA256=$SHA256" >> $GITHUB_ENV

      - name: Build Signed Release APK & Debug APK
        working-directory: android
        run: |
          ./gradlew assembleRelease assembleDebug --stacktrace

      - name: Stage & Verify Signed APK
        run: |
          mkdir -p release-output
          cp android/app/build/outputs/apk/release/app-release.apk release-output/H7SKER-signed-release.apk
          cp android/app/build/outputs/apk/debug/app-debug.apk release-output/H7SKER-debug.apk
          APKSIGNER="$(ls -1 $ANDROID_HOME/build-tools/*/apksigner | sort -V | tail -n 1)"
          "$APKSIGNER" verify --verbose release-output/H7SKER-signed-release.apk
          echo "=== APK lib/ & asset entries ==="
          unzip -l release-output/H7SKER-signed-release.apk | grep -E "lib/|classes|AndroidManifest|assets/public/index" || true
          ls -lh release-output/

      - name: Upload Signed Release APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: H7SKER-signed-release-apk
          path: release-output/H7SKER-signed-release.apk

      - name: Upload Debug APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: H7SKER-debug-apk
          path: release-output/H7SKER-debug.apk

      - name: Publish GitHub Release
        uses: softprops/action-gh-release@v2
        with:
          tag_name: \${{ startsWith(github.ref, 'refs/tags/') && github.ref_name || format('v1.0.{0}', github.run_number) }}
          name: H7SKER APK \${{ startsWith(github.ref, 'refs/tags/') && github.ref_name || format('v1.0.{0}', github.run_number) }}
          body: |
            Automated signed Android release build for **H7SKER** (\`com.h7sker.wallet\`) — zero GitHub secrets required.
            - \`H7SKER-signed-release.apk\` — Auto-signed release APK (install directly on Android)
            - \`H7SKER-debug.apk\` — Debug APK

            ### Signing Certificate Fingerprints
            - **SHA-1**: \`\${{ env.CERT_SHA1 }}\`
            - **SHA-256**: \`\${{ env.CERT_SHA256 }}\`
          files: |
            release-output/H7SKER-signed-release.apk
            release-output/H7SKER-debug.apk
          draft: false
          prerelease: false
          make_latest: true
`;

export const APK_BUILD_README_MD = `# H7SKER — Android APK Build & Auto-Publish (Zero Secrets)

1. Push all files (including \`.github/workflows/publish.yml\` and \`android/\`) to a GitHub repository (\`main\` branch).
2. GitHub Actions automatically runs **Publish H7SKER Signed APK** (\`publish.yml\`), auto-generates a release keystore, builds the web app, syncs Capacitor Android, signs & verifies both APKs, prints the **SHA-1** and **SHA-256** fingerprints in the job summary/release notes, and publishes \`H7SKER-signed-release.apk\` + \`H7SKER-debug.apk\` in **Releases** and **Artifacts**.

## No GitHub Secrets Required
- Commit your \`android/app/google-services.json\` directly in the repo (and make sure its \`project_id\` matches \`firebase-applet-config.json\`).
- The workflow automatically signs the APK using \`keytool\` and prints the SHA-1 / SHA-256 fingerprints so you can add them in Firebase Console → Project Settings → Android App (\`com.h7sker.wallet\`).
- Optionally, you may still override \`google-services.json\` via \`GOOGLE_SERVICES_JSON_BASE64\`.

## Important: Keep Firebase Project Matched
Your web config (\`firebase-applet-config.json\`) and Android config (\`android/app/google-services.json\`) **must** belong to the same Firebase project ID, or native Google Sign-In tokens will be rejected.

## Local Build
\`\`\`bash
npm install --legacy-peer-deps
npm run build
npx cap sync android
cd android && ./gradlew assembleRelease assembleDebug
\`\`\`
`;

export const ENV_EXAMPLE_TXT = `GEMINI_API_KEY="MY_GEMINI_API_KEY"
APP_URL="MY_APP_URL"
`;

/** Complete list of static text files in the Android/Gradle/GitHub project scaffold. */
export function getAndroidProjectFiles(): AndroidProjectSpec[] {
  return [
    { path: 'capacitor.config.json', content: CAPACITOR_CONFIG_JSON },
    { path: '.github/workflows/publish.yml', content: GITHUB_PUBLISH_YML },
    { path: 'APK_BUILD_README.md', content: APK_BUILD_README_MD },
    { path: '.env.example', content: ENV_EXAMPLE_TXT },
    { path: 'android/.gitignore', content: ANDROID_GITIGNORE },
    { path: 'android/build.gradle', content: ANDROID_BUILD_GRADLE },
    { path: 'android/settings.gradle', content: ANDROID_SETTINGS_GRADLE },
    { path: 'android/gradle.properties', content: ANDROID_GRADLE_PROPERTIES },
    { path: 'android/variables.gradle', content: ANDROID_VARIABLES_GRADLE },
    { path: 'android/keystore.properties.example', content: KEYSTORE_PROPERTIES_EXAMPLE },
    { path: 'android/gradle/wrapper/gradle-wrapper.properties', content: GRADLE_WRAPPER_PROPERTIES },
    { path: 'android/app/build.gradle', content: ANDROID_APP_BUILD_GRADLE },
    { path: 'android/app/proguard-rules.pro', content: PROGUARD_RULES },
    { path: 'android/app/libs/README.txt', content: ANDROID_LIBS_README },
    { path: 'android/app/libs/.gitkeep', content: '' },
    { path: 'android/app/src/main/jniLibs/arm64-v8a/.gitkeep', content: '' },
    { path: 'android/app/src/main/jniLibs/armeabi-v7a/.gitkeep', content: '' },
    { path: 'android/app/src/main/jniLibs/x86_64/.gitkeep', content: '' },
    { path: 'android/app/src/main/AndroidManifest.xml', content: ANDROID_MANIFEST_XML },
    { path: 'android/app/src/main/java/com/h7sker/wallet/MainActivity.java', content: MAIN_ACTIVITY_JAVA },
    { path: 'android/app/src/main/res/values/strings.xml', content: RES_STRINGS_XML },
    { path: 'android/app/src/main/res/values/colors.xml', content: RES_COLORS_XML },
    { path: 'android/app/src/main/res/values/styles.xml', content: RES_STYLES_XML },
    { path: 'android/app/src/main/res/xml/file_paths.xml', content: RES_FILE_PATHS_XML },
    { path: 'android/app/src/main/res/drawable/ic_launcher_background.xml', content: RES_IC_LAUNCHER_BG_XML },
    { path: 'android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml', content: RES_ADAPTIVE_ICON_XML },
    { path: 'android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml', content: RES_ADAPTIVE_ICON_XML },
  ];
}
