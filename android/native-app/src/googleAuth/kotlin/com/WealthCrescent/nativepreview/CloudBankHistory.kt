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
import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.DatabaseError
import com.google.firebase.database.FirebaseDatabase
import com.google.firebase.database.ValueEventListener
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
    val workbook = remember(auth, uid) {
        FirebaseDatabase.getInstance(auth.app, DATABASE_URL)
            .getReference("users").child(uid).child("bank")
    }
    var revision by remember(workbook) { mutableIntStateOf(0) }
    var result by remember(workbook, revision) { mutableStateOf<Result<BankWorkbook>?>(null) }

    DisposableEffect(workbook, revision) {
        val listener = object : ValueEventListener {
            override fun onDataChange(snapshot: DataSnapshot) {
                if (auth.currentUser?.uid == uid) result = Result.success(snapshot.toBankWorkbook())
            }

            override fun onCancelled(error: DatabaseError) {
                if (auth.currentUser?.uid == uid) result = Result.failure(error.toException())
            }
        }
        workbook.addValueEventListener(listener)
        onDispose { workbook.removeEventListener(listener) }
    }

    val loaded = result
    when {
        loaded == null -> Text("Loading Bank accounts…")
        loaded.isFailure -> {
            Text("Could not load Bank accounts.")
            TextButton(onClick = { revision++ }) { Text("Retry Bank accounts") }
        }
        else -> BankAccounts(loaded.getOrThrow())
    }
}

@Composable
private fun BankAccounts(workbook: BankWorkbook) {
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

    val entries = workbook.entries[selected.id].orEmpty()
    val incomplete = null in workbook.incompleteHistory || selected.id in workbook.incompleteHistory
    if (incomplete) {
        Text("Some transactions could not be read. Balances are unavailable.")
    } else {
        val balances = remember(selected, entries) { sharedBankBalances(selected.opening, entries) }
        Text("Cleared balance: ${balances.cleared.displayAmount()} ${selected.currency}")
        Text("Pending activity: ${balances.pending.displayAmount()} ${selected.currency}")
    }

    var limit by remember(selected.id) { mutableIntStateOf(BANK_PAGE_SIZE) }
    if (entries.isEmpty() && !incomplete) Text("No transactions in this account.")
    entries.take(limit).forEach { entry ->
        val status = if (entry.pending) " · Pending" else ""
        val amount = entry.amount.displayAmount()
        val signed = if (entry.amount.signum() > 0) "+$amount" else amount
        Text("${entry.date} · ${entry.description} · $signed ${selected.currency}$status")
    }
    if (entries.size > limit) {
        TextButton(onClick = { limit += BANK_PAGE_SIZE }) { Text("Show older Bank transactions") }
    }
}

private data class BankAccount(
    val id: String,
    val label: String,
    val currency: String,
    val opening: BigDecimal,
    val archived: Boolean,
)

private data class BankWorkbook(
    val accounts: List<BankAccount>,
    val entries: Map<String, List<SharedBankEntry>>,
    val incompleteAccounts: Boolean,
    val incompleteHistory: Set<String?>,
)

private fun DataSnapshot.toBankWorkbook(): BankWorkbook {
    var incompleteAccounts = false
    val accounts = child("settings").child("accounts").children.mapNotNull { account ->
        if (account.child("isLiability").value == true) return@mapNotNull null
        account.toBankAccount().also { if (it == null) incompleteAccounts = true }
    }.sortedBy { it.archived }

    val incompleteHistory = mutableSetOf<String?>()
    val entries = mutableMapOf<String, MutableList<SharedBankEntry>>()
    for (row in child("transactions").children) {
        val accountId = row.text("accountId")
        val entry = row.toBankEntry()
        if (accountId == null || entry == null) {
            incompleteHistory.add(accountId)
        } else {
            entries.getOrPut(accountId) { mutableListOf() }.add(entry)
        }
    }
    val ordered = entries.mapValues { (_, rows) ->
        rows.sortedWith(compareByDescending<SharedBankEntry> { it.date }.thenByDescending { it.time })
    }
    return BankWorkbook(accounts, ordered, incompleteAccounts, incompleteHistory)
}

private fun DataSnapshot.toBankAccount(): BankAccount? {
    val id = text("id") ?: return null
    val name = text("nickname") ?: text("name") ?: return null
    val currency = text("currencyCode") ?: return null
    val opening = number("openingBalance") ?: return null
    val archived = child("isActive").value == false
    val suffix = if (archived) " · Archived" else ""
    return BankAccount(id, "$name · $currency$suffix", currency, opening, archived)
}

private fun DataSnapshot.toBankEntry(): SharedBankEntry? {
    return SharedBankEntry(
        date = text("date") ?: return null,
        time = text("time").orEmpty(),
        description = text("description") ?: "Bank transaction",
        amount = number("amount") ?: return null,
        pending = child("isPending").value == true,
    )
}

private fun DataSnapshot.text(field: String) = (child(field).value as? String)?.takeIf { it.isNotBlank() }

private fun DataSnapshot.number(field: String) = (child(field).value as? Number)?.toString()?.toBigDecimalOrNull()

private fun BigDecimal.displayAmount() = stripTrailingZeros().toPlainString()
