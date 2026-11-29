package com.WealthCrescent.nativepreview

import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.FirebaseDatabase
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.tasks.await

private const val DATABASE_URL = "https://qse-app-default-rtdb.asia-southeast1.firebasedatabase.app"
private const val RECENT_ENTRY_LIMIT = 20

@Composable
internal fun CloudCashEntries(auth: FirebaseAuth, uid: String) {
    var revision by remember(uid) { mutableIntStateOf(0) }
    var entries by remember(uid, revision) { mutableStateOf<List<CloudCashEntry>?>(null) }
    var failed by remember(uid, revision) { mutableStateOf(false) }

    LaunchedEffect(auth, uid, revision) {
        try {
            val snapshot = FirebaseDatabase.getInstance(auth.app, DATABASE_URL)
                .getReference("users").child(uid).child("cash").child("entries")
                .get().await()
            if (auth.currentUser?.uid == uid) {
                entries = snapshot.children.map { it.toCloudCashEntry() }.sortedByDescending { it.date }
            }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            if (auth.currentUser?.uid == uid) failed = true
        }
    }

    Text("Cash from your WealthCrescent account")
    val loaded = entries
    when {
        failed -> Text("Could not load your Cash entries.")
        loaded == null -> Text("Loading Cash entries…")
        loaded.isEmpty() -> Text("Your account has no Cash entries.")
        else -> {
            if (loaded.size > RECENT_ENTRY_LIMIT) Text("Showing the latest $RECENT_ENTRY_LIMIT of ${loaded.size} entries.")
            loaded.take(RECENT_ENTRY_LIMIT).forEach { entry ->
                val sign = if (entry.deposit) "+" else "−"
                Text("${entry.date} · ${entry.title} · $sign${entry.amount} ${entry.currency}")
            }
        }
    }
    if (failed || loaded != null) {
        TextButton(onClick = { revision++ }) { Text(if (failed) "Retry" else "Refresh Cash entries") }
    }
}

private data class CloudCashEntry(
    val date: String,
    val title: String,
    val amount: String,
    val currency: String,
    val deposit: Boolean,
)

private fun DataSnapshot.toCloudCashEntry(): CloudCashEntry {
    val amount = requireNotNull(child("amount").value as? Number)
    val deposit = child("isDeposit").value as? Boolean ?: when (child("type").value) {
        "IN" -> true
        "OUT" -> false
        else -> error("Missing cash direction")
    }
    return CloudCashEntry(
        date = requireNotNull(child("date").value as? String),
        title = (child("title").value as? String).orEmpty().ifBlank { "Cash entry" },
        amount = amount.toString().toBigDecimal().stripTrailingZeros().toPlainString(),
        currency = requireNotNull(child("currencyCode").value as? String),
        deposit = deposit,
    )
}
