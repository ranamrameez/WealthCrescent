plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Compile Google sign-in only for registered test builds.
val googleAuthEnabled = providers.gradleProperty("wcGoogleAuth").orNull == "true"

fun publicAuthValue(property: String, pattern: Regex): String {
    val value = providers.gradleProperty(property).orNull.orEmpty()
    require(value.isEmpty() || pattern.matches(value)) { "Invalid value for $property" }
    return value
}

android {
    namespace = "com.WealthCrescent.nativepreview"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.WealthCrescent.nativepreview"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        if (googleAuthEnabled) {
            applicationIdSuffix = ".auth"
            resValue("string", "wc_firebase_app_id", publicAuthValue("wcFirebaseAppId", Regex("1:[0-9]+:android:[a-f0-9]+")))
            resValue("string", "wc_firebase_api_key", publicAuthValue("wcFirebaseApiKey", Regex("[A-Za-z0-9_-]+")))
            resValue("string", "wc_google_web_client_id", publicAuthValue("wcGoogleWebClientId", Regex("[A-Za-z0-9-]+[.]apps[.]googleusercontent[.]com")))
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures {
        compose = true
        resValues = googleAuthEnabled
    }
    sourceSets.named("main") {
        val authSource = if (googleAuthEnabled) "googleAuth" else "localOnly"
        java.srcDir("src/$authSource/kotlin")
    }
}

dependencies {
    testImplementation("junit:junit:4.13.2")
    implementation(platform("androidx.compose:compose-bom:2024.12.01"))
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.compose.material3:material3")
    if (googleAuthEnabled) {
        implementation(platform("com.google.firebase:firebase-bom:33.9.0"))
        implementation("com.google.firebase:firebase-auth")
        implementation("com.google.firebase:firebase-database")
        implementation("androidx.credentials:credentials:1.3.0")
        implementation("androidx.credentials:credentials-play-services-auth:1.3.0")
        implementation("com.google.android.libraries.identity.googleid:googleid:1.1.1")
        implementation("org.jetbrains.kotlinx:kotlinx-coroutines-play-services:1.9.0")
    }
}
