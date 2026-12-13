package com.WealthCrescent.nativepreview

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
internal fun CashLedgerScreen(
    entries: List<CashEntry>,
    exportCompleted: Boolean,
    exportStatus: String?,
    onExport: () -> Unit,
    onClear: () -> Boolean,
) {
    var confirmClear by remember { mutableStateOf(false) }
    var clearFailed by remember { mutableStateOf(false) }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Card(modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Legacy device-only Cash data", style = MaterialTheme.typography.titleLarge)
                Text(
                    "These records are stored only on this device and are not part of your cloud account. " +
                        "Export a recovery file and review it before clearing the old device copy.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.error,
                )
                Text("Entries: ${entries.size} · Balance: ${formatCash(entries.cashBalance())}")
            }
        }

        entries.forEach { entry ->
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(entry.description, style = MaterialTheme.typography.titleMedium)
                        Text(formatCash(entry.amount), style = MaterialTheme.typography.titleMedium)
                    }
                    Text(entry.date.toString(), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }

        Button(onClick = onExport, modifier = Modifier.fillMaxWidth(), enabled = entries.isNotEmpty()) {
            Text("Export device recovery JSON")
        }
        exportStatus?.let { Text(it, style = MaterialTheme.typography.bodySmall) }

        Button(
            onClick = { confirmClear = true },
            modifier = Modifier.fillMaxWidth(),
            enabled = entries.isNotEmpty() && exportCompleted,
        ) {
            Text("Clear legacy device data")
        }
        if (!exportCompleted) {
            Text(
                "Clearing is disabled until a recovery file has been saved successfully.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        if (clearFailed) {
            Text("The device copy could not be cleared. Your entries remain on this device.", color = MaterialTheme.colorScheme.error)
        }
    }

    if (confirmClear) {
        AlertDialog(
            onDismissRequest = { confirmClear = false },
            title = { Text("Clear legacy device Cash data?") },
            text = { Text("This permanently removes the old device-only entries. Confirm that you saved and checked the recovery JSON file first.") },
            confirmButton = {
                TextButton(onClick = {
                    clearFailed = !onClear()
                    if (!clearFailed) confirmClear = false
                }) { Text("Clear device copy") }
            },
            dismissButton = {
                TextButton(onClick = { confirmClear = false }) { Text("Cancel") }
            },
        )
    }
}
