package com.WealthCrescent.nativepreview

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.database.DataSnapshot
import com.google.firebase.database.DatabaseError
import com.google.firebase.database.DatabaseReference
import com.google.firebase.database.MutableData
import com.google.firebase.database.Transaction
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.util.Locale
import java.util.UUID
import kotlin.coroutines.resume
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine

internal data class CloudCashEdit(val baseline: DataSnapshot, val previous: CloudCashEntry? = null)

@Composable
internal fun CloudCashEditor(
    auth: FirebaseAuth,
    uid: String,
    workbook: DatabaseReference,
    edit: CloudCashEdit,
    onClose: () -> Unit,
) {
    val previous = edit.previous
    val defaultCurrency = edit.baseline.child("settings/defaultCurrency").value as? String ?: "USD"
    var title by remember(edit) { mutableStateOf(previous?.title.orEmpty()) }
    var amount by remember(edit) { mutableStateOf(previous?.amount.orEmpty()) }
    var currency by remember(edit) { mutableStateOf(previous?.currency ?: defaultCurrency) }
    var date by remember(edit) { mutableStateOf(previous?.date ?: LocalDate.now().toString()) }
    var note by remember(edit) { mutableStateOf(previous?.note.orEmpty()) }
    var time by remember(edit) { mutableStateOf(previous?.time.orEmpty()) }
    var timezone by remember(edit) { mutableStateOf(previous?.timezone.orEmpty()) }
    var deposit by remember(edit) { mutableStateOf(previous?.deposit ?: true) }
    var pending by remember(edit) { mutableStateOf(previous?.pending ?: false) }
    var saving by remember(edit) { mutableStateOf(false) }
    var outcome by remember(edit) { mutableStateOf<CashSaveResult?>(null) }
    val scope = rememberCoroutineScope()
    val value = amount.trim().toDoubleOrNull()?.takeIf { it.isFinite() && it > 0 }
    val validDate = date.length == 10 && runCatching { LocalDate.parse(date) }.isSuccess
    val normalizedCurrency = currency.trim().uppercase(Locale.ROOT)
    val validCurrency = normalizedCurrency.matches(Regex("[A-Z]{3}"))
    val validTime = time.isBlank() || runCatching { LocalTime.parse(time.trim()) }.isSuccess
    val validTimezone = timezone.isBlank() || timezone == previous?.timezone || timezone.trim() in ZoneId.getAvailableZoneIds()
    val editable = !saving && outcome != CashSaveResult.Conflict

    AlertDialog(
        onDismissRequest = { if (!saving) onClose() },
        title = { Text(if (previous == null) "Add shared Cash entry" else "Edit shared Cash entry") },
        text = {
            Column(
                Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                OutlinedTextField(title, { title = it }, enabled = editable, label = { Text("Title") }, singleLine = true)
                OutlinedTextField(
                    amount, { amount = it }, enabled = editable, label = { Text("Amount") },
                    isError = amount.isNotBlank() && value == null,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                )
                OutlinedTextField(
                    currency, { currency = it }, enabled = editable && previous == null,
                    label = { Text("Currency code") }, singleLine = true,
                )
                OutlinedTextField(
                    date, { date = it }, enabled = editable, label = { Text("Date (YYYY-MM-DD)") },
                    isError = !validDate, singleLine = true,
                )
                OutlinedTextField(note, { note = it }, enabled = editable, label = { Text("Note (optional)") })
                OutlinedTextField(
                    time, { time = it }, enabled = editable, label = { Text("Time (HH:MM, optional)") },
                    isError = !validTime, singleLine = true,
                )
                OutlinedTextField(
                    timezone, { timezone = it }, enabled = editable,
                    label = { Text("Timezone (optional)") },
                    supportingText = { Text("Use a timezone such as Asia/Qatar.") },
                    isError = !validTimezone, singleLine = true,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(selected = deposit, onClick = { deposit = true }, enabled = editable, label = { Text("Money in") })
                    FilterChip(selected = !deposit, onClick = { deposit = false }, enabled = editable, label = { Text("Money out") })
                }
                FilterChip(selected = pending, onClick = { pending = !pending }, enabled = editable, label = { Text("Pending") })
                when (outcome) {
                    CashSaveResult.Conflict -> Text("Cash changed on another device. Close this form and reopen it from the latest ledger.")
                    CashSaveResult.Failed -> Text("Could not save the entry. Try again.")
                    else -> if (saving) Text("Waiting for Firebase to confirm the save…")
                }
            }
        },
        confirmButton = {
            Button(
                enabled = editable && value != null && validDate && validCurrency && validTime && validTimezone,
                onClick = {
                    val parsedAmount = value ?: return@Button
                    saving = true
                    outcome = null
                    val fields = mapOf(
                        "title" to title.trim(),
                        "amount" to parsedAmount,
                        "date" to date,
                        "isDeposit" to deposit,
                        "isPending" to pending,
                        "note" to note.takeUnless { it.isBlank() },
                        "time" to time.trim().ifEmpty { null },
                        "timezone" to timezone.trim().ifEmpty { null },
                    )
                    scope.launch {
                        outcome = saveCloudCash(auth, uid, workbook, edit, normalizedCurrency, fields)
                        saving = false
                        if (outcome == CashSaveResult.Saved) onClose()
                    }
                },
            ) { Text("Save") }
        },
        dismissButton = { TextButton(onClick = onClose, enabled = !saving) { Text("Close") } },
    )
}

@Composable
internal fun CloudCashDeleteDialog(
    auth: FirebaseAuth,
    uid: String,
    workbook: DatabaseReference,
    edit: CloudCashEdit,
    onClose: () -> Unit,
) {
    val entry = requireNotNull(edit.previous)
    var saving by remember(edit) { mutableStateOf(false) }
    var outcome by remember(edit) { mutableStateOf<CashSaveResult?>(null) }
    val scope = rememberCoroutineScope()
    AlertDialog(
        onDismissRequest = { if (!saving) onClose() },
        title = { Text("Delete shared Cash entry?") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("${entry.date} · ${entry.title.ifBlank { "Cash entry" }} · ${entry.amount} ${entry.currency}")
                Text("This removes the entry from your WealthCrescent account, including the web ledger.")
                when {
                    saving -> Text("Waiting for Firebase to confirm deletion…")
                    outcome == CashSaveResult.Conflict -> Text("Cash changed on another device. Close this dialog and select the latest entry.")
                    outcome == CashSaveResult.Failed -> Text("Could not delete the entry. Try again.")
                    else -> Unit
                }
            }
        },
        confirmButton = {
            Button(
                enabled = !saving && outcome != CashSaveResult.Conflict,
                onClick = {
                    saving = true
                    outcome = null
                    scope.launch {
                        outcome = saveCloudCash(auth, uid, workbook, edit, entry.currency, emptyMap(), delete = true)
                        saving = false
                        if (outcome == CashSaveResult.Saved) onClose()
                    }
                },
            ) { Text("Delete") }
        },
        dismissButton = { TextButton(onClick = onClose, enabled = !saving) { Text("Cancel") } },
    )
}

private enum class CashSaveResult { Saved, Conflict, Failed }

private suspend fun saveCloudCash(
    auth: FirebaseAuth,
    uid: String,
    workbook: DatabaseReference,
    edit: CloudCashEdit,
    currency: String,
    fields: Map<String, Any?>,
    delete: Boolean = false,
): CashSaveResult = suspendCancellableCoroutine { continuation ->
    val expected = edit.baseline.value
    val timestamp = Instant.now().toString()
    val newId = UUID.randomUUID().toString()
    workbook.runTransaction(object : Transaction.Handler {
        override fun doTransaction(current: MutableData): Transaction.Result {
            if (!continuation.isActive || auth.currentUser?.uid != uid) return Transaction.abort()
            // Match the web workbook compare-and-set. Firebase retries this handler on a remote conflict.
            if (current.value != expected) {
                // Firebase can invoke the handler before its local transaction cache is populated.
                // A null no-op probes the server without overwriting an existing workbook.
                return if (current.value == null && expected != null) Transaction.success(current) else Transaction.abort()
            }
            val entries = current.child("entries")
            val previous = edit.previous
            if (previous == null) {
                if (delete) return Transaction.abort()
                val index = (entries.children.mapNotNull { it.key?.toIntOrNull() }.maxOrNull() ?: -1) + 1
                val serial = (entries.children.filter { it.child("currencyCode").value == currency }
                    .mapNotNull { (it.child("serialNumber").value as? Number)?.toLong() }.maxOrNull() ?: 0L) + 1
                entries.child(index.toString()).value = fields.filterValues { it != null } + mapOf(
                    "id" to newId,
                    "currencyCode" to currency,
                    "categoryID" to "cat_uncategorized",
                    "serialNumber" to serial,
                    "source" to "manual",
                    "timestamp" to timestamp,
                )
                if (expected == null) current.child("settings/defaultCurrency").value = "USD"
            } else {
                val entry = entries.child(previous.key)
                if (entry.child("id").value != previous.id || entry.child("isLinked").value == true) return Transaction.abort()
                if (delete) {
                    // Web Cash stores entries as a dense array. Reindex after removing the row.
                    entries.value = entries.children.filter { it.key != previous.key }.map { it.value }
                } else {
                    fields.forEach { (name, value) -> entry.child(name).value = value }
                }
            }
            current.child("_updated").value = timestamp
            return Transaction.success(current)
        }

        override fun onComplete(error: DatabaseError?, committed: Boolean, snapshot: DataSnapshot?) {
            if (!continuation.isActive) return
            val result = when {
                error != null || auth.currentUser?.uid != uid -> CashSaveResult.Failed
                committed && snapshot?.exists() == true -> CashSaveResult.Saved
                else -> CashSaveResult.Conflict
            }
            continuation.resume(result)
        }
    }, false)
}
