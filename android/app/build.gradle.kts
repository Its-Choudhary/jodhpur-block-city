// The Android app: one window that shows the game from files inside the app. No libraries, no permissions besides the internet for playing online.
// tools/app-files.mjs puts the game into src/main/assets before this runs.
plugins { id("com.android.application") }

val number = rootProject.file("version.txt").readText().trim().toInt()

android {
    namespace = "io.github.itschoudhary.blockcity"
    compileSdk = 36
    defaultConfig {
        applicationId = "io.github.itschoudhary.blockcity"
        minSdk = 26
        targetSdk = 35
        versionCode = number
        versionName = "1.$number"
    }
    // The finished app is signed afterwards on the owner's computer (tools/sign-apk.mjs), so the key never lies on GitHub.
    buildTypes { release { isMinifyEnabled = true; proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt")) } }
    buildFeatures { buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    androidResources { noCompress += listOf("gz_", "bin", "jpg", "woff2") }
    dependenciesInfo { includeInApk = false }
}
