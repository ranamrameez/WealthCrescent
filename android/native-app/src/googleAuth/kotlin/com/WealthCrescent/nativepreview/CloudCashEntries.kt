package com.WealthCrescent.nativepreview

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.unit.dp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.DatabaseError
import com.google.firebase.database.FirebaseDatabase
import com.google.firebase.database.ValueEventListener

internal const val DATABASE_URL = "https://qse-app-default-rtdb.asia-southeast1.firebasedatabase.app"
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
    var depositFilter by remember(workbook) { mutableStateOf<Boolean?>(null) }
    var pendingFilter by remember(workbook) { mutableStateOf<Boolean?>(null) }
    var historyPeriod by remember(workbook) { mutableStateOf(CashHistoryPeriod()) }
    var periodEditorOpen by remember(workbook) { mutableStateOf(false) }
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
            val unreadable = loaded.child("entries").childrenCount - entries.size
            if (unreadable > 0) {
                Text("$unreadable Cash entries could not be read. Balances are unavailable.")
            } else {
                val balances = remember(scopedEntries) {
                    sharedCashBalances(scopedEntries.map {
                        CashBalanceMovement(it.currency, it.amount.toBigDecimal(), it.deposit, it.pending)
                    })
                }
                if (balances.isNotEmpty()) Text("Lifetime balances")
                balances.forEach { (currency, balance) ->
                    Text("$currency cleared: ${balance.cleared.stripTrailingZeros().toPlainString()}")
                    Text("$currency pending: ${balance.pending.stripTrailingZeros().toPlainString()}")
                }
            }
            OutlinedButton(onClick = { periodEditorOpen = true }) {
                Text("History dates: ${historyPeriod.label()}")
            }
            CashHistoryFilter("Direction", depositFilter, "Money in", "Money out") {
                depositFilter = it
                visibleCount = RECENT_ENTRY_LIMIT
            }
            CashHistoryFilter("Status", pendingFilter, "Pending", "Cleared") {
                pendingFilter = it
                visibleCount = RECENT_ENTRY_LIMIT
            }
            val history = remember(scopedEntries, historyPeriod, depositFilter, pendingFilter) {
                scopedEntries.filter { entry ->
                    historyPeriod.includes(entry.date) &&
                        (depositFilter == null || entry.deposit == depositFilter) &&
                        (pendingFilter == null || entry.pending == pendingFilter)
                }
            }
            if (history.isEmpty()) {
                Text(when {
                    historyPeriod != CashHistoryPeriod() || depositFilter != null || pendingFilter != null ->
                        "No Cash entries match these filters."
                    selectedCurrency != null -> "No Cash entries in $selectedCurrency."
                    else -> "No Cash entries to display."
                })
            }
            key(uid) {
                CloudCashExport(auth, uid, history, complete = unreadable == 0L)
            }
            if (history.size > visibleCount) Text("Showing $visibleCount of ${history.size} entries.")
            history.take(visibleCount).forEach { entry ->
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
            if (history.size > visibleCount) {
                TextButton(onClick = { visibleCount += RECENT_ENTRY_LIMIT }) { Text("Show older Cash entries") }
            }
        }
    }

    if (periodEditorOpen) {
        LedgerHistoryPeriodDialog(
            period = historyPeriod,
            onApply = {
                historyPeriod = it
                visibleCount = RECENT_ENTRY_LIMIT
                periodEditorOpen = false
            },
            onClose = { periodEditorOpen = false },
        )
    }

    deleting?.let { edit ->
        CloudCashDeleteDialog(auth, uid, workbook, edit, onClose = { deleting = null })
    }
    editor?.let { edit ->
        CloudCashEditor(auth, uid, workbook, edit, onClose = { editor = null })
    }
}

@Composable
private fun CashHistoryFilter(
    label: String,
    selection: Boolean?,
    trueLabel: String,
    falseLabel: String,
    onSelect: (Boolean?) -> Unit,
) {
    var expanded by remember { mutableStateOf(false) }
    val options = listOf(null to "All", true to trueLabel, false to falseLabel)

    Box {
        OutlinedButton(onClick = { expanded = true }) {
            Text("$label: ${options.first { it.first == selection }.second}")
        }
        DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            options.forEach { (value, text) ->
                DropdownMenuItem(
                    text = { Text(text) },
                    onClick = {
                        onSelect(value)
                        expanded = false
                    },
                )
            }
        }
    }
}

@Composable
internal fun LedgerHistoryPeriodDialog(
    period: CashHistoryPeriod,
    onApply: (CashHistoryPeriod) -> Unit,
    onClose: () -> Unit,
    title: String = "Cash history dates",
) {
    var startText by remember(period) { mutableStateOf(period.start?.toString().orEmpty()) }
    var endText by remember(period) { mutableStateOf(period.end?.toString().orEmpty()) }
    val start = parseCashHistoryDate(startText.trim())
    val end = parseCashHistoryDate(endText.trim())
    val invalidStart = startText.isNotBlank() && start == null
    val invalidEnd = endText.isNotBlank() && end == null
    val proposed = CashHistoryPeriod(start, end)

    AlertDialog(
        onDismissRequest = onClose,
        title = { Text(title) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Enter dates as YYYY-MM-DD. Leave either date blank for an open range.")
                OutlinedTextField(
                    value = startText, onValueChange = { startText = it },
                    label = { Text("Start date") }, singleLine = true, isError = invalidStart,
                )
                OutlinedTextField(
                    value = endText, onValueChange = { endText = it },
                    label = { Text("End date") }, singleLine = true, isError = invalidEnd,
                )
                if (!proposed.isValid) Text("End date must be on or after the start date.")
                TextButton(onClick = { onApply(CashHistoryPeriod()) }) { Text("Clear date filter") }
            }
        },
        confirmButton = {
            TextButton(
                onClick = { onApply(proposed) },
                enabled = !invalidStart && !invalidEnd && proposed.isValid,
            ) { Text("Apply") }
        },
        dismissButton = { TextButton(onClick = onClose) { Text("Cancel") } },
    )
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
