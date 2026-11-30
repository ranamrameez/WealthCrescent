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
import java.time.LocalDate
import java.util.UUID
import kotlinx.coroutines.launch

@Composable
internal fun BankAddDialog(repository: CloudBankRepository, target: BankAddTarget, onClose: () -> Unit) {
    val requestId = remember(target) { UUID.randomUUID().toString() }
    var date by remember(target) { mutableStateOf(LocalDate.now().toString()) }
    var amount by remember(target) { mutableStateOf("") }
    var description by remember(target) { mutableStateOf("") }
    var deposit by remember(target) { mutableStateOf(true) }
    var saving by remember(target) { mutableStateOf(false) }
    var outcome by remember(target) { mutableStateOf<BankSaveResult?>(null) }
    val scope = rememberCoroutineScope()
    val signedAmount = bankSignedAmount(amount, deposit)
    val validDate = date.length == 10 && runCatching { LocalDate.parse(date) }.isSuccess
    val editable = !saving && outcome == null

    AlertDialog(
        onDismissRequest = { if (!saving) onClose() },
        title = { Text("Add Bank transaction") },
        text = {
            Column(
                Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(target.account.label)
                OutlinedTextField(description, { description = it }, enabled = editable, label = { Text("Description") })
                OutlinedTextField(
                    amount, { amount = it }, enabled = editable, label = { Text("Amount (${target.account.currency})") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), singleLine = true,
                    isError = amount.isNotBlank() && signedAmount == null,
                )
                OutlinedTextField(
                    date, { date = it }, enabled = editable, label = { Text("Date (YYYY-MM-DD)") },
                    singleLine = true, isError = !validDate,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(selected = deposit, onClick = { deposit = true }, label = { Text("Money in") }, enabled = editable)
                    FilterChip(selected = !deposit, onClick = { deposit = false }, label = { Text("Money out") }, enabled = editable)
                }
                when (outcome) {
                    BankSaveResult.Conflict -> Text("Bank data changed. Close this form and reopen it from the latest ledger.")
                    BankSaveResult.Failed -> Text("Save could not be confirmed. Check the ledger before entering this transaction again.")
                    else -> if (saving) Text("Waiting for the Bank transaction to save…")
                }
            }
        },
        confirmButton = {
            Button(
                enabled = editable && validDate && signedAmount != null && description.isNotBlank(),
                onClick = {
                    if (saving || outcome != null) return@Button
                    val value = signedAmount ?: return@Button
                    saving = true
                    scope.launch {
                        outcome = repository.add(target, requestId, date, description.trim(), value)
                        saving = false
                        if (outcome == BankSaveResult.Saved) onClose()
                    }
                },
            ) { Text("Save") }
        },
        dismissButton = { TextButton(onClick = onClose, enabled = !saving) { Text("Close") } },
    )
}
