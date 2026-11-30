package com.WealthCrescent.nativepreview

import android.content.ActivityNotFoundException
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import com.google.firebase.auth.FirebaseAuth
import java.io.IOException
import java.time.LocalDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
internal fun CloudCashExport(auth: FirebaseAuth, uid: String, history: List<CloudCashEntry>, complete: Boolean) {
    val resolver = LocalContext.current.contentResolver
    val scope = rememberCoroutineScope()
    var pending by remember { mutableStateOf<List<CashCsvRow>?>(null) }
    var writing by remember { mutableStateOf(false) }
    var result by remember { mutableStateOf<String?>(null) }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/csv")) { uri ->
        val rows = pending
        pending = null
        if (uri == null || auth.currentUser?.uid != uid) return@rememberLauncherForActivityResult
        if (rows == null) {
            result = "Export was interrupted. Select Export history CSV to try again."
            return@rememberLauncherForActivityResult
        }

        writing = true
        scope.launch {
            val saved = withContext(Dispatchers.IO) {
                if (auth.currentUser?.uid != uid) return@withContext false
                try {
                    resolver.openOutputStream(uri, "wt")?.bufferedWriter(Charsets.UTF_8)?.use { writer ->
                        writer.writeCashCsv(rows)
                    } != null
                } catch (_: IOException) {
                    false
                } catch (_: SecurityException) {
                    false
                }
            }
            writing = false
            result = if (saved) "Cash history exported." else "Could not save the CSV. Try another location."
        }
    }

    TextButton(
        enabled = complete && history.isNotEmpty() && pending == null && !writing,
        onClick = {
            if (auth.currentUser?.uid == uid) {
                pending = history.map { entry ->
                    CashCsvRow(entry.date, entry.time, entry.title, entry.currency, entry.amount, entry.deposit, entry.pending)
                }
                result = null
                try {
                    picker.launch("wealthcrescent-cash-${LocalDate.now()}.csv")
                } catch (_: ActivityNotFoundException) {
                    pending = null
                    result = "No document picker is available."
                }
            }
        },
    ) { Text("Export history CSV") }
    if (writing) Text("Saving Cash history…")
    result?.let { Text(it) }
}
