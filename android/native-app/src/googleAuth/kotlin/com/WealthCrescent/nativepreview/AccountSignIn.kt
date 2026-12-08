package com.WealthCrescent.nativepreview

import android.content.Context
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.ClearCredentialException
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseException
import com.google.firebase.FirebaseOptions
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.GoogleAuthProvider
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext

// Firebase Auth is shared by the process, including across Accounts tab and activity recreation.
private var authRequestInFlight by mutableStateOf(false)

@Composable
internal fun AccountSignIn() {
    val context = LocalContext.current
    val webClientId = context.getString(R.string.wc_google_web_client_id)
    val auth = remember(context, webClientId) { previewFirebaseAuth(context, webClientId) }

    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Google account", style = MaterialTheme.typography.titleMedium)
            Text("Cash and Bank records belong to your authenticated cloud account. Offline financial editing is disabled.")
            if (auth == null) {
                Text("Google sign-in requires a configured test build.")
            } else {
                SignInControls(auth, webClientId)
            }
        }
    }
}

@Composable
private fun SignInControls(auth: FirebaseAuth, webClientId: String) {
    val context = LocalContext.current
    val manager = remember(context) { CredentialManager.create(context.applicationContext) }
    val scope = rememberCoroutineScope()
    var user by remember(auth) { mutableStateOf(auth.currentUser) }
    var status by remember { mutableStateOf<String?>(null) }

    DisposableEffect(auth) {
        val listener = FirebaseAuth.AuthStateListener { user = it.currentUser }
        auth.addAuthStateListener(listener)
        onDispose { auth.removeAuthStateListener(listener) }
    }

    val signedIn = user != null
    Text(if (signedIn) "Signed in as ${user?.email ?: "a Google account"}" else "Use your WealthCrescent Google account.")
    Button(
        enabled = !authRequestInFlight,
        onClick = {
            scope.launch {
                if (authRequestInFlight) return@launch
                authRequestInFlight = true
                status = null
                try {
                    status = if (auth.currentUser != null) {
                        // Never leave device-only financial records behind when
                        // signing out: they could be mistaken for the next user's
                        // account. Require the owner to export and explicitly
                        // clear the legacy recovery copy first.
                        val legacyLedger = CashLedger(context)
                        val legacyEntries = runCatching { legacyLedger.load() }.getOrElse {
                            status = "Could not verify legacy device Cash data. Export or recover it before signing out."
                            return@launch
                        }
                        if (legacyEntries.isNotEmpty()) {
                            status = "Export and clear the legacy device Cash data in Accounts before signing out."
                            return@launch
                        }
                        if (!legacyLedger.clear()) {
                            status = "Could not clear the legacy device Cash storage. Try again before signing out."
                            return@launch
                        }
                        withContext(NonCancellable) {
                            auth.signOut()
                            manager.clearCredentialState(ClearCredentialStateRequest())
                        }
                        "Signed out. Device-only financial data is cleared."
                    } else {
                        signIn(context, manager, auth, webClientId)
                        null
                    }
                } catch (_: GetCredentialCancellationException) {
                    status = "Sign-in cancelled."
                } catch (_: GetCredentialException) {
                    status = "Google sign-in is unavailable. Check your device account and try again."
                } catch (_: GoogleIdTokenParsingException) {
                    status = "Google returned an invalid sign-in response. Try again."
                } catch (_: FirebaseException) {
                    status = "WealthCrescent could not verify the selected Google account."
                } catch (_: ClearCredentialException) {
                    status = "Signed out. Your device may still suggest the previous Google account."
                } finally {
                    user = auth.currentUser
                    authRequestInFlight = false
                }
            }
        },
    ) {
        Text(if (signedIn) "Sign out" else "Sign in with Google")
    }
    user?.uid?.takeIf { auth.currentUser?.uid == it }?.let { uid ->
        CloudBankHistory(auth, uid)
        CloudCashEntries(auth, uid)
    }
    val message = if (authRequestInFlight) "Working…" else status
    message?.let {
        Text(it, Modifier.semantics { liveRegion = LiveRegionMode.Polite })
    }
}

private suspend fun signIn(
    context: Context,
    manager: CredentialManager,
    auth: FirebaseAuth,
    webClientId: String,
) {
    val request = GetCredentialRequest(
        listOf(GetSignInWithGoogleOption.Builder(webClientId).build()),
    )
    val credential = manager.getCredential(context, request).credential
    if (credential !is CustomCredential || credential.type != GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
        throw GoogleIdTokenParsingException(IllegalArgumentException("Unexpected credential type"))
    }
    val idToken = GoogleIdTokenCredential.createFrom(credential.data).idToken
    // The Firebase task can still update the session after its coroutine is cancelled.
    // Retain the request guard until that task finishes.
    withContext(NonCancellable) {
        auth.signInWithCredential(GoogleAuthProvider.getCredential(idToken, null)).await()
    }
}

private fun previewFirebaseAuth(context: Context, webClientId: String): FirebaseAuth? {
    val appId = context.getString(R.string.wc_firebase_app_id)
    val apiKey = context.getString(R.string.wc_firebase_api_key)
    if (appId.isBlank() || apiKey.isBlank() || webClientId.isBlank()) return null

    val name = "wealthcrescent-native-auth"
    val app = FirebaseApp.getApps(context).firstOrNull { it.name == name }
        ?: FirebaseApp.initializeApp(
            context,
            FirebaseOptions.Builder()
                .setProjectId("qse-app")
                .setApplicationId(appId)
                .setApiKey(apiKey)
                .build(),
            name,
        )
    return FirebaseAuth.getInstance(app)
}
