package com.WealthCrescent.nativepreview

import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.DatabaseError
import com.google.firebase.database.FirebaseDatabase
import com.google.firebase.database.ValueEventListener
import com.google.firebase.database.MutableData
import com.google.firebase.database.Transaction
import java.math.BigDecimal
import java.time.Instant
import kotlin.coroutines.resume
import kotlinx.coroutines.suspendCancellableCoroutine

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
    suspend fun add(target: BankAddTarget, id: String, date: String, description: String, amount: Double):
        BankSaveResult = suspendCancellableCoroutine { continuation ->
        val timestamp = Instant.now().toString()
        val accountId = target.account.id
        workbook.runTransaction(object : Transaction.Handler {
            override fun doTransaction(current: MutableData): Transaction.Result {
                if (!continuation.isActive || auth.currentUser?.uid != uid) return Transaction.abort()
                val rows = current.child("transactions")
                if (rows.children.any { it.child("id").value == id }) return Transaction.success(current)
                if (current.value != target.baseline) {
                    // A cold transaction cache can require a no-op probe for the server value.
                    return if (current.value == null) Transaction.success(current) else Transaction.abort()
                }
                val account = current.child("settings/accounts").children.firstOrNull { it.child("id").value == accountId }
                    ?: return Transaction.abort()
                if (account.child("isActive").value == false || account.child("isLiability").value == true) {
                    return Transaction.abort()
                }
                val indices = rows.children.map { it.key?.toIntOrNull() ?: return Transaction.abort() }
                val index = indices.maxOrNull() ?: -1
                val serial = rows.children.filter { it.child("accountId").value == accountId }
                    .mapNotNull { (it.child("serialNumber").value as? Number)?.toLong() }
                    .maxOrNull() ?: 0L
                if (index == Int.MAX_VALUE || serial >= 9_007_199_254_740_991L) return Transaction.abort()
                rows.child((index + 1).toString()).value = mapOf(
                    "id" to id,
                    "accountId" to accountId,
                    "date" to date,
                    "description" to description,
                    "amount" to amount,
                    "isDeposit" to (amount > 0),
                    "isPending" to false,
                    "categoryID" to "cat_uncategorized",
                    "source" to "manual",
                    "serialNumber" to serial + 1,
                    "timestamp" to timestamp,
                )
                current.child("_updated").value = timestamp
                return Transaction.success(current)
            }

            override fun onComplete(error: DatabaseError?, committed: Boolean, snapshot: DataSnapshot?) {
                if (!continuation.isActive) return
                val saved = snapshot?.child("transactions")?.children?.any { it.child("id").value == id } == true
                continuation.resume(when {
                    error != null || auth.currentUser?.uid != uid -> BankSaveResult.Failed
                    committed && saved -> BankSaveResult.Saved
                    else -> BankSaveResult.Conflict
                })
            }
        }, false)
    }
}

internal data class BankAddTarget(val account: BankAccount, val baseline: Any)

internal enum class BankSaveResult { Saved, Conflict, Failed }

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
    val baseline: Any?,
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
        newestBankEntries(rows)
    }
    return BankWorkbook(accounts, ordered, incompleteAccounts, incompleteHistory, value)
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
        serialNumber = (child("serialNumber").value as? Number)?.toLong() ?: 0L,
        description = text("description") ?: "Bank transaction",
        amount = number("amount") ?: return null,
        pending = child("isPending").value == true,
    )
}

private fun DataSnapshot.text(field: String) = (child(field).value as? String)?.takeIf { it.isNotBlank() }

private fun DataSnapshot.number(field: String) = (child(field).value as? Number)?.toString()?.toBigDecimalOrNull()
