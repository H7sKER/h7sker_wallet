Place any extra Java/Android .jar or .aar library files inside this folder (android/app/libs/).
Gradle automatically compiles them via:
    implementation fileTree(include: ['*.jar', '*.aar'], dir: 'libs')

Place any native .so libraries inside android/app/src/main/jniLibs/<abi>/ (e.g., arm64-v8a/, armeabi-v7a/).
They are packaged automatically into lib/<abi>/ inside the signed APK (useLegacyPackaging = true).
