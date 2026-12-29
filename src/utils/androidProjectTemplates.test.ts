import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {
  buildDetailedPackageJson,
  getAndroidProjectFiles,
  H7_APP_ID,
  H7_APP_NAME,
} from './androidProjectTemplates.ts';

test('buildDetailedPackageJson includes Capacitor deps, Android scripts, and metadata', () => {
  const raw = JSON.stringify({
    name: 'react-example',
    dependencies: { react: '^19.0.1', firebase: '^13.5.1' },
    devDependencies: { typescript: '^7.0.2' },
  });
  const out = JSON.parse(buildDetailedPackageJson(raw));

  assert.equal(out.name, 'h7sker');
  assert.equal(out.version, '1.0.0');
  assert.equal(out.dependencies.react, '^19.0.1');
  assert.equal(out.dependencies.firebase, '^13.5.1');
  assert.ok(out.dependencies['@capacitor/core']);
  assert.ok(out.dependencies['@capacitor/android']);
  assert.ok(out.dependencies['@capacitor/haptics']);
  assert.ok(out.devDependencies['@capacitor/cli']);
  assert.ok(out.scripts['android:release'].includes('assembleRelease'));
  assert.ok(out.scripts['android:debug'].includes('assembleDebug'));
  assert.ok(out.scripts['cap:sync'].includes('cap sync android'));
});

test('getAndroidProjectFiles includes complete Gradle, manifest permissions, signing, libs, and publish.yml', () => {
  const files = getAndroidProjectFiles();
  const byPath = new Map(files.map((f) => [f.path, f.content]));

  const requiredPaths = [
    'capacitor.config.json',
    '.github/workflows/publish.yml',
    'android/build.gradle',
    'android/settings.gradle',
    'android/gradle.properties',
    'android/variables.gradle',
    'android/gradle/wrapper/gradle-wrapper.properties',
    'android/app/build.gradle',
    'android/app/proguard-rules.pro',
    'android/app/libs/README.txt',
    'android/app/src/main/jniLibs/arm64-v8a/.gitkeep',
    'android/app/src/main/AndroidManifest.xml',
    'android/app/src/main/java/com/h7sker/wallet/MainActivity.java',
    'android/app/src/main/res/values/strings.xml',
    'android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    'android/app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
  ];

  for (const p of requiredPaths) {
    assert.ok(byPath.has(p), `Missing required project file: ${p}`);
  }

  const manifest = byPath.get('android/app/src/main/AndroidManifest.xml')!;
  for (const perm of [
    'android.permission.INTERNET',
    'android.permission.ACCESS_NETWORK_STATE',
    'android.permission.USE_BIOMETRIC',
    'android.permission.USE_FINGERPRINT',
    'android.permission.CAMERA',
    'android.permission.VIBRATE',
    'android.permission.POST_NOTIFICATIONS',
  ]) {
    assert.ok(manifest.includes(perm), `Missing permission ${perm}`);
  }
  assert.ok(manifest.includes('@mipmap/ic_launcher'));
  assert.ok(manifest.includes('@mipmap/ic_launcher_round'));
  assert.ok(manifest.includes('android:extractNativeLibs="true"'));

  const appGradle = byPath.get('android/app/build.gradle')!;
  assert.ok(appGradle.includes(`applicationId "${H7_APP_ID}"`));
  assert.ok(appGradle.includes('signingConfigs'));
  assert.ok(appGradle.includes('useLegacyPackaging = true'));
  assert.ok(appGradle.includes("fileTree(include: ['*.jar', '*.aar'], dir: 'libs')"));

  const publishYml = byPath.get('.github/workflows/publish.yml')!;
  assert.ok(publishYml.includes('assembleRelease'));
  assert.ok(publishYml.includes('"$APKSIGNER" verify --verbose'));
  assert.ok(publishYml.includes('softprops/action-gh-release@v2'));
  assert.ok(publishYml.includes('gradle-wrapper.jar'));
  assert.ok(publishYml.includes(H7_APP_NAME));

  // Verify the bundled real Gradle 8.7 wrapper JAR exists and is valid ZIP archive magic bytes (PK)
  const jarBuf = fs.readFileSync('public/android-wrapper/gradle-wrapper.jar');
  assert.ok(jarBuf.length > 30000, 'gradle-wrapper.jar should be full official binary');
  assert.equal(jarBuf[0], 0x50); // 'P'
  assert.equal(jarBuf[1], 0x4b); // 'K'
});
