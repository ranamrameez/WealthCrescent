package com.WealthCrescent.nativepreview

import androidx.compose.foundation.layout.Box
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import com.google.firebase.auth.FirebaseAuth
import java.math.BigDecimal

private const val BANK_PAGE_SIZE = 20

@Composable
internal fun CloudBankHistory(auth: FirebaseAuth, uid: String) {
    key(auth, uid) {
        var open by remember { mutableStateOf(false) }
        Text("Shared Bank", Modifier.semantics { heading() }, style = MaterialTheme.typography.titleMedium)
        TextButton(onClick = { open = !open }) {
            Text(if (open) "Hide Bank accounts" else "Show Bank accounts")
        }
        if (open) BankHistory(auth, uid)
    }
}

@Composable
private fun BankHistory(auth: FirebaseAuth, uid: String) {
    val repository = remember(auth, uid) { CloudBankRepository(auth, uid) }
    var revision by remember(repository) { mutableIntStateOf(0) }
    var result by remember(repository, revision) { mutableStateOf<Result<BankWorkbook>?>(null) }

    DisposableEffect(repository, revision) {
        val unsubscribe = repository.observe { result = it }
        onDispose { unsubscribe() }
    }

    val loaded = result
    when {
        loaded == null -> Text("Loading Bank accounts…")
        loaded.isFailure -> {
            Text("Could not load Bank accounts.")
            TextButton(onClick = { revision++ }) { Text("Retry Bank accounts") }
        }
        else -> BankAccounts(repository, loaded.getOrThrow())
    }
}

@Composable
private fun BankAccounts(repository: CloudBankRepository, workbook: BankWorkbook) {
    if (workbook.incompleteAccounts) Text("Some Bank accounts could not be displayed.")
    if (workbook.accounts.isEmpty()) {
        if (!workbook.incompleteAccounts) Text("No Bank accounts are available.")
        return
    }

    var accountId by remember { mutableStateOf<String?>(null) }
    var menuOpen by remember { mutableStateOf(false) }
    val selected = workbook.accounts.firstOrNull { it.id == accountId } ?: workbook.accounts.first()
    Box {
        OutlinedButton(onClick = { menuOpen = true }) { Text(selected.label) }
        DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
            workbook.accounts.forEach { account ->
                DropdownMenuItem(
                    text = { Text(account.label) },
                    onClick = {
                        accountId = account.id
                        menuOpen = false
                    },
                )
            }
        }
    }

    var draft by remember { mutableStateOf<BankAddTarget?>(null) }
    val baseline = workbook.baseline
    if (!selected.archived && baseline != null) {
        TextButton(onClick = { draft = BankAddTarget(selected, baseline) }) { Text("Add Bank transaction") }
    }
    draft?.let { BankAddDialog(repository, it, onClose = { draft = null }) }

    val entries = workbook.entries[selected.id].orEmpty()
    val incomplete = null in workbook.incompleteHistory || selected.id in workbook.incompleteHistory
    if (incomplete) {
        Text("Some transactions could not be read. Balances are unavailable.")
    } else {
        val balances = remember(selected, entries) { sharedBankBalances(selected.opening, entries) }
        Text("Cleared balance (all dates): ${balances.cleared.displayAmount()} ${selected.currency}")
        Text("Pending activity (all dates): ${balances.pending.displayAmount()} ${selected.currency}")
    }

    var period by remember(selected.id) { mutableStateOf(CashHistoryPeriod()) }
    var periodOpen by remember(selected.id) { mutableStateOf(false) }
    OutlinedButton(onClick = { periodOpen = true }) {
        Text("History dates: ${period.label()}")
    }
    if (periodOpen) {
        LedgerHistoryPeriodDialog(
            period = period,
            onApply = {
                period = it
                periodOpen = false
            },
            onClose = { periodOpen = false },
            title = "Bank history dates",
        )
    }

    val history = remember(entries, period) { entries.filter { period.includes(it.date) } }
    var limit by remember(selected.id, period) { mutableIntStateOf(BANK_PAGE_SIZE) }
    if (history.isEmpty() && !incomplete) {
        Text(if (entries.isEmpty()) "No transactions in this account." else "No Bank transactions match these dates.")
    }
    history.take(limit).forEach { entry ->
        val status = if (entry.pending) " · Pending" else ""
        val amount = entry.amount.displayAmount()
        val signed = if (entry.amount.signum() > 0) "+$amount" else amount
        Text("${entry.date} · ${entry.description} · $signed ${selected.currency}$status")
    }
    if (history.size > limit) {
        TextButton(onClick = { limit += BANK_PAGE_SIZE }) { Text("Show older Bank transactions") }
    }
}

private fun BigDecimal.displayAmount() = stripTrailingZeros().toPlainString()
