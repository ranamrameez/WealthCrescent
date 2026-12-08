package com.WealthCrescent.nativepreview

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MaterialTheme(colorScheme = if (isSystemInDarkTheme()) darkColorScheme() else lightColorScheme()) {
                PreviewApp()
            }
        }
    }
}

private enum class PreviewPage(val label: String, val initial: String) {
    Overview("Overview", "O"),
    Accounts("Accounts", "A"),
}

@Composable
private fun PreviewApp() {
    var page by rememberSaveable { mutableStateOf(PreviewPage.Overview) }
    val context = LocalContext.current
    val ledger = remember(context) { CashLedger(context) }
    val initialEntries = remember(ledger) { runCatching { ledger.load() } }
    var cashEntries by remember(ledger) { mutableStateOf(initialEntries.getOrDefault(emptyList())) }
    var exportCompleted by remember(ledger) { mutableStateOf(false) }
    var exportStatus by remember(ledger) { mutableStateOf<String?>(null) }
    val exportLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("application/json"),
    ) { uri ->
        if (uri == null) {
            exportCompleted = false
            exportStatus = "Export cancelled. The device copy has not been changed."
        } else {
            val result = runCatching {
                val output = context.contentResolver.openOutputStream(uri)
                    ?: error("Could not open the selected recovery file.")
                output.use { it.write(ledger.exportJson(cashEntries).toByteArray(Charsets.UTF_8)) }
            }
            if (result.isSuccess) {
                exportCompleted = true
                exportStatus = "Recovery JSON saved. Review the file before clearing the device copy."
            } else {
                exportCompleted = false
                exportStatus = "Export failed: ${result.exceptionOrNull()?.message ?: "unknown error"}. Device data remains unchanged."
            }
        }
    }
    val tabState = rememberSaveableStateHolder()
    BackHandler(enabled = page != PreviewPage.Overview) { page = PreviewPage.Overview }

    val colors = MaterialTheme.colorScheme
    val ambientTint = if (isSystemInDarkTheme()) 0.12f else 0.08f

    Scaffold(
        bottomBar = {
            NavigationBar {
                PreviewPage.entries.forEach { destination ->
                    NavigationBarItem(
                        selected = page == destination,
                        onClick = { page = destination },
                        icon = { Text(destination.initial, Modifier.clearAndSetSemantics {}) },
                        label = { Text(destination.label) },
                    )
                }
            }
        },
    ) { insets ->
        tabState.SaveableStateProvider(page.name) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(colors.primary.copy(alpha = ambientTint), Color.Transparent),
                            endY = with(LocalDensity.current) { 320.dp.toPx() },
                        ),
                    )
                    .padding(insets)
                    .verticalScroll(rememberScrollState())
                    .padding(24.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                Text(page.label, Modifier.semantics { heading() }, style = MaterialTheme.typography.headlineLarge)
                when (page) {
                    PreviewPage.Overview -> {
                        BalanceCard("Financial records", "Cloud only")
                        Text("Sign in on the Accounts tab to access your Cash and Bank data. Offline financial editing is disabled.")
                        if (cashEntries.isNotEmpty()) {
                            Text(
                                "This device still contains ${cashEntries.size} legacy Cash entries. Export them from Accounts before clearing the old device copy.",
                                color = colors.error,
                            )
                        }
                    }
                    PreviewPage.Accounts -> {
                        AccountSignIn()
                        if (initialEntries.isFailure) {
                            Text("Legacy device Cash data could not be opened. Do not clear app data; contact support for recovery.", color = colors.error)
                        } else if (cashEntries.isNotEmpty()) {
                            CashLedgerScreen(
                                entries = cashEntries,
                                exportCompleted = exportCompleted,
                                exportStatus = exportStatus,
                                onExport = { exportLauncher.launch("wealthcrescent-local-cash-recovery.json") },
                                onClear = {
                                    val cleared = runCatching { ledger.clear() }.getOrDefault(false)
                                    if (cleared) {
                                        cashEntries = emptyList()
                                        exportCompleted = false
                                        exportStatus = "Legacy device Cash data cleared."
                                    }
                                    cleared
                                },
                            )
                        } else {
                            Text("No legacy device-only Cash data found. Cash and Bank records are cloud-only.")
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun BalanceCard(label: String, balance: String) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(label, style = MaterialTheme.typography.titleMedium)
            Text(balance, style = MaterialTheme.typography.headlineSmall)
        }
    }
}
