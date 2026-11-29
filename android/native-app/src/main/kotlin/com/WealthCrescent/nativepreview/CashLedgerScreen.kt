package com.WealthCrescent.nativepreview

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import java.time.LocalDate
import java.util.UUID

@Composable
internal fun CashLedgerScreen(entries: List<CashEntry>, save: (List<CashEntry>) -> Boolean) {
    var editingId by rememberSaveable { mutableStateOf<String?>(null) }
    var editorOpen by rememberSaveable { mutableStateOf(false) }
    var deletingId by rememberSaveable { mutableStateOf<String?>(null) }
    var deleteFailed by rememberSaveable { mutableStateOf(false) }

    Text("Cash stored on this device", style = MaterialTheme.typography.bodyMedium)
    Button(onClick = { editingId = null; editorOpen = true }) { Text("Add cash entry") }
    if (entries.isEmpty()) Text("No cash entries yet.")
    entries.asReversed().forEach { entry ->
        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(entry.description, style = MaterialTheme.typography.titleMedium)
                Text(formatCash(entry.amount))
                Text(entry.date.toString(), style = MaterialTheme.typography.bodySmall)
                Row {
                    TextButton(onClick = { editingId = entry.id; editorOpen = true }) { Text("Edit") }
                    TextButton(onClick = { deletingId = entry.id; deleteFailed = false }) { Text("Delete") }
                }
            }
        }
    }
    if (editorOpen) {
        val previous = entries.find { it.id == editingId }
        CashEntryEditor(previous, onDismiss = { editorOpen = false }) { entry ->
            val updated = if (previous == null) entries + entry else entries.map { if (it.id == entry.id) entry else it }
            save(updated).also { if (it) editorOpen = false }
        }
    }
    entries.find { it.id == deletingId }?.let { entry ->
        AlertDialog(
            onDismissRequest = { deletingId = null },
            title = { Text("Delete cash entry?") },
            text = { Text(if (deleteFailed) "Could not save the deletion. Try again." else entry.description) },
            confirmButton = {
                TextButton(onClick = {
                    if (save(entries.filterNot { it.id == entry.id })) deletingId = null else deleteFailed = true
                }) { Text("Delete") }
            },
            dismissButton = { TextButton(onClick = { deletingId = null }) { Text("Cancel") } },
        )
    }
}

@Composable
private fun CashEntryEditor(previous: CashEntry?, onDismiss: () -> Unit, onSave: (CashEntry) -> Boolean) {
    var description by rememberSaveable { mutableStateOf(previous?.description.orEmpty()) }
    var amount by rememberSaveable { mutableStateOf(previous?.amount?.abs()?.toPlainString().orEmpty()) }
    var incoming by rememberSaveable { mutableStateOf(previous == null || previous.amount.signum() > 0) }
    var date by rememberSaveable { mutableStateOf((previous?.date ?: LocalDate.now()).toString()) }
    var saveFailed by rememberSaveable { mutableStateOf(false) }
    val parsedAmount = parseCashAmount(amount)
    val parsedDate = runCatching { LocalDate.parse(date) }.getOrNull()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (previous == null) "Add cash entry" else "Edit cash entry") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(selected = incoming, onClick = { incoming = true }, label = { Text("Money in") })
                    FilterChip(selected = !incoming, onClick = { incoming = false }, label = { Text("Money out") })
                }
                OutlinedTextField(description, { if (it.length <= 100) description = it }, label = { Text("Description") }, singleLine = true)
                OutlinedTextField(
                    amount, { if (it.length <= 16) amount = it }, label = { Text("Amount (QAR)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    supportingText = { Text("Enter a positive amount with up to two decimal places.") },
                    isError = amount.isNotBlank() && parsedAmount == null,
                    singleLine = true,
                )
                OutlinedTextField(date, { if (it.length <= 10) date = it }, label = { Text("Date (YYYY-MM-DD)") }, isError = parsedDate == null, singleLine = true)
                if (saveFailed) Text("Could not save the entry. Try again.", color = MaterialTheme.colorScheme.error)
            }
        },
        confirmButton = {
            Button(
                enabled = description.isNotBlank() && parsedAmount != null && parsedDate != null,
                onClick = {
                    if (parsedAmount != null && parsedDate != null) {
                        val signedAmount = if (incoming) parsedAmount else parsedAmount.negate()
                        saveFailed = !onSave(CashEntry(previous?.id ?: UUID.randomUUID().toString(), description.trim(), signedAmount, parsedDate))
                    }
                },
            ) { Text("Save") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}
