package com.WealthCrescent.nativepreview

import androidx.compose.foundation.layout.Box
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.DatabaseError
import com.google.firebase.database.FirebaseDatabase
import com.google.firebase.database.ValueEventListener

private const val DATABASE_URL = "https://qse-app-default-rtdb.asia-southeast1.firebasedatabase.app"
private const val RECENT_ENTRY_LIMIT = 20

@Composable
internal fun CloudCashEntries(auth: FirebaseAuth, uid: String) {
    val workbook = remember(auth, uid) {
        FirebaseDatabase.getInstance(auth.app, DATABASE_URL)
            .getReference("users").child(uid).child("cash")
    }
    var revision by remember(workbook) { mutableIntStateOf(0) }
    var snapshot by remember(workbook, revision) { mutableStateOf<DataSnapshot?>(null) }
    var failed by remember(workbook, revision) { mutableStateOf(false) }
    var visibleCount by remember(workbook) { mutableIntStateOf(RECENT_ENTRY_LIMIT) }
    var selectedCurrency by remember(workbook) { mutableStateOf<String?>(null) }
    var currencyMenuOpen by remember(workbook) { mutableStateOf(false) }
    var editor by remember(workbook) { mutableStateOf<CloudCashEdit?>(null) }
    var deleting by remember(workbook) { mutableStateOf<CloudCashEdit?>(null) }

    DisposableEffect(workbook, revision) {
        val listener = object : ValueEventListener {
            override fun onDataChange(value: DataSnapshot) {
                if (auth.currentUser?.uid == uid) snapshot = value
            }

            override fun onCancelled(error: DatabaseError) {
                if (auth.currentUser?.uid == uid) failed = true
            }
        }
        workbook.addValueEventListener(listener)
        onDispose { workbook.removeEventListener(listener) }
    }

    Text("Cash from your WealthCrescent account")
    val loaded = snapshot
    when {
        failed -> {
            Text("Could not load your Cash entries.")
            TextButton(onClick = { revision++ }) { Text("Retry") }
        }
        loaded == null -> Text("Loading Cash entries…")
        else -> {
            val entries = remember(loaded) {
                loaded.child("entries").children.mapNotNull { it.toCloudCashEntry() }
                    .sortedWith(compareByDescending<CloudCashEntry> { it.date }.thenByDescending { it.time })
            }
            TextButton(onClick = { editor = CloudCashEdit(loaded) }) { Text("Add shared Cash entry") }
            val currencies = remember(entries) { entries.map { it.currency }.distinct().sorted() }
            if (currencies.isNotEmpty()) {
                Box {
                    OutlinedButton(onClick = { currencyMenuOpen = true }) {
                        Text("Currency: ${selectedCurrency ?: "All"}")
                    }
                    DropdownMenu(
                        expanded = currencyMenuOpen,
                        onDismissRequest = { currencyMenuOpen = false },
                    ) {
                        DropdownMenuItem(text = { Text("All currencies") }, onClick = {
                            selectedCurrency = null
                            visibleCount = RECENT_ENTRY_LIMIT
                            currencyMenuOpen = false
                        })
                        currencies.forEach { currency ->
                            DropdownMenuItem(text = { Text(currency) }, onClick = {
                                selectedCurrency = currency
                                visibleCount = RECENT_ENTRY_LIMIT
                                currencyMenuOpen = false
                            })
                        }
                    }
                }
            }
            val scopedEntries = remember(entries, selectedCurrency) {
                selectedCurrency?.let { currency -> entries.filter { it.currency == currency } } ?: entries
            }
            if (scopedEntries.isEmpty()) {
                Text(selectedCurrency?.let { "No Cash entries in $it." } ?: "No Cash entries to display.")
            }
            val unreadable = loaded.child("entries").childrenCount - entries.size
            if (unreadable > 0) {
                Text("$unreadable Cash entries could not be read. Balances are unavailable.")
            } else {
                val balances = remember(scopedEntries) {
                    sharedCashBalances(scopedEntries.map {
                        CashBalanceMovement(it.currency, it.amount.toBigDecimal(), it.deposit, it.pending)
                    })
                }
                balances.forEach { (currency, balance) ->
                    Text("$currency cleared: ${balance.cleared.stripTrailingZeros().toPlainString()}")
                    Text("$currency pending: ${balance.pending.stripTrailingZeros().toPlainString()}")
                }
            }
            if (scopedEntries.size > visibleCount) Text("Showing $visibleCount of ${scopedEntries.size} entries.")
            scopedEntries.take(visibleCount).forEach { entry ->
                val sign = if (entry.deposit) "+" else "−"
                val status = if (entry.pending) " · Pending" else ""
                Text("${entry.date} · ${entry.title.ifBlank { "Cash entry" }} · $sign${entry.amount} ${entry.currency}$status")
                if (!entry.linked) {
                    Row {
                        TextButton(onClick = { editor = CloudCashEdit(loaded, entry) }) { Text("Edit") }
                        TextButton(onClick = { deleting = CloudCashEdit(loaded, entry) }) { Text("Delete") }
                    }
                }
            }
            if (scopedEntries.size > visibleCount) {
                TextButton(onClick = { visibleCount += RECENT_ENTRY_LIMIT }) { Text("Show older Cash entries") }
            }
        }
    }

    deleting?.let { edit ->
        CloudCashDeleteDialog(auth, uid, workbook, edit, onClose = { deleting = null })
    }
    editor?.let { edit ->
        CloudCashEditor(auth, uid, workbook, edit, onClose = { editor = null })
    }
}

internal data class CloudCashEntry(
    val key: String,
    val id: String,
    val date: String,
    val time: String,
    val timezone: String,
    val note: String,
    val title: String,
    val amount: String,
    val currency: String,
    val deposit: Boolean,
    val pending: Boolean,
    val linked: Boolean,
)

private fun DataSnapshot.toCloudCashEntry(): CloudCashEntry? {
    val amount = (child("amount").value as? Number)?.toString()?.toBigDecimalOrNull() ?: return null
    val deposit = child("isDeposit").value as? Boolean ?: when (child("type").value) {
        "IN" -> true
        "OUT" -> false
        else -> return null
    }
    return CloudCashEntry(
        key = key ?: return null,
        id = child("id").value as? String ?: return null,
        date = child("date").value as? String ?: return null,
        time = (child("time").value as? String).orEmpty(),
        timezone = (child("timezone").value as? String).orEmpty(),
        note = (child("note").value as? String).orEmpty(),
        title = (child("title").value as? String).orEmpty(),
        amount = amount.stripTrailingZeros().toPlainString(),
        currency = child("currencyCode").value as? String ?: return null,
        deposit = deposit,
        pending = child("isPending").value == true,
        linked = child("isLinked").value == true,
    )
}
