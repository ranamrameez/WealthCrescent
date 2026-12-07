package com.WealthCrescent.nativepreview

import android.content.Context
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import org.json.JSONArray

internal data class CashEntry(
    val id: String,
    val description: String,
    val amount: BigDecimal,
    val date: LocalDate,
)

internal fun parseCashAmount(input: String): BigDecimal? {
    val normalized = input.trim().replace(',', '.')
    if (!Regex("""[0-9]{1,12}(\.[0-9]{1,2})?""").matches(normalized)) return null
    return normalized.toBigDecimal().setScale(2).takeIf { it.signum() > 0 }
}

internal fun List<CashEntry>.cashBalance(): BigDecimal = fold(BigDecimal.ZERO.setScale(2)) { total, entry ->
    total + entry.amount
}

internal fun formatCash(amount: BigDecimal): String = "QAR ${amount.toPlainString()}"

/** Device-only legacy data is exported as a recovery archive, never as a cloud backup. */
internal fun encodeLegacyCashRecovery(
    entries: List<CashEntry>,
    createdAt: String = Instant.now().toString(),
): String {
    val rows = entries.joinToString(",") { entry ->
        """{"id":${jsonString(entry.id)},"description":${jsonString(entry.description)},"amount":${jsonString(entry.amount.toPlainString())},"date":${jsonString(entry.date.toString())}}"""
    }
    return """{"_backup":{"version":1,"scope":"legacy-device-recovery","createdAt":${jsonString(createdAt)}},"cashEntries":[${rows}]}"""
}

private fun jsonString(value: String): String = buildString {
    append('"')
    value.forEach { character ->
        when (character) {
            '"' -> append("\\\"")
            '\\' -> append("\\\\")
            '\b' -> append("\\b")
            '\u000C' -> append("\\f")
            '\n' -> append("\\n")
            '\r' -> append("\\r")
            '\t' -> append("\\t")
            else -> if (character.code < 0x20) {
                append("\\u").append(character.code.toString(16).padStart(4, '0'))
            } else {
                append(character)
            }
        }
    }
    append('"')
}

internal class CashLedger(context: Context) {
    private val appContext = context.applicationContext
    private val preferences = appContext.getSharedPreferences("local_cash_ledger", Context.MODE_PRIVATE)

    /** Read-only access to the pre-cloud local ledger, retained only for recovery. */
    fun load(): List<CashEntry> {
        val rows = JSONArray(preferences.getString("entries", "[]") ?: "[]")
        return List(rows.length()) { index ->
            val row = rows.getJSONObject(index)
            CashEntry(
                row.getString("id"),
                row.getString("description"),
                row.getString("amount").toBigDecimal(),
                LocalDate.parse(row.getString("date")),
            )
        }
    }

    fun exportJson(entries: List<CashEntry>): String = encodeLegacyCashRecovery(entries)

    /** Clear only after the user has successfully exported and confirmed the recovery file. */
    fun clear(): Boolean = appContext.deleteSharedPreferences("local_cash_ledger")
}
