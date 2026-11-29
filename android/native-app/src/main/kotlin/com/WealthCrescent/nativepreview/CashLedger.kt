package com.WealthCrescent.nativepreview

import android.content.Context
import java.math.BigDecimal
import java.time.LocalDate
import org.json.JSONArray
import org.json.JSONObject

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

internal class CashLedger(context: Context) {
    private val preferences = context.getSharedPreferences("local_cash_ledger", Context.MODE_PRIVATE)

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

    fun save(entries: List<CashEntry>): Boolean {
        val rows = JSONArray()
        entries.forEach { entry ->
            rows.put(JSONObject()
                .put("id", entry.id)
                .put("description", entry.description)
                .put("amount", entry.amount.toPlainString())
                .put("date", entry.date.toString()))
        }
        return preferences.edit().putString("entries", rows.toString()).commit()
    }
}
