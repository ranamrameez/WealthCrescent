package com.WealthCrescent.nativepreview

import java.io.Writer

internal data class CashCsvRow(
    val date: String,
    val time: String,
    val title: String,
    val currency: String,
    val amount: String,
    val deposit: Boolean,
    val pending: Boolean,
)

internal fun Writer.writeCashCsv(rows: List<CashCsvRow>) {
    write("Date,Time,Title,Currency,Amount,Direction,Status\r\n")
    rows.forEach { row ->
        val trimmed = row.title.trimStart()
        val title = if (trimmed.firstOrNull() in listOf('=', '+', '-', '@')) "'${row.title}" else row.title
        write(listOf(
            row.date, row.time, title, row.currency, row.amount,
            if (row.deposit) "IN" else "OUT",
            if (row.pending) "Pending" else "Cleared",
        ).joinToString(",") { field ->
            buildString {
                append('"')
                field.forEach { character ->
                    if (character == '"') append('"')
                    append(character)
                }
                append('"')
            }
        })
        write("\r\n")
    }
}
