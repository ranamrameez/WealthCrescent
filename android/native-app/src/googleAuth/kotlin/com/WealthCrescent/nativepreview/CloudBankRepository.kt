package com.WealthCrescent.nativepreview

import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.DatabaseError
import com.google.firebase.database.FirebaseDatabase
import com.google.firebase.database.ValueEventListener
import java.math.BigDecimal

internal class CloudBankRepository(private val auth: FirebaseAuth, private val uid: String) {
    private val workbook = FirebaseDatabase.getInstance(auth.app, DATABASE_URL)
        .getReference("users").child(uid).child("bank")

    fun observe(onResult: (Result<BankWorkbook>) -> Unit): () -> Unit {
        val listener = object : ValueEventListener {
            override fun onDataChange(snapshot: DataSnapshot) {
                if (auth.currentUser?.uid == uid) onResult(Result.success(snapshot.toBankWorkbook()))
            }

            override fun onCancelled(error: DatabaseError) {
                if (auth.currentUser?.uid == uid) onResult(Result.failure(error.toException()))
            }
        }
        workbook.addValueEventListener(listener)
        return { workbook.removeEventListener(listener) }
    }
}

internal data class BankAccount(
    val id: String,
    val label: String,
    val currency: String,
    val opening: BigDecimal,
    val archived: Boolean,
)

internal data class BankWorkbook(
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
