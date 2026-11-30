package com.WealthCrescent.nativepreview

import java.time.LocalDate
import java.time.format.DateTimeParseException

internal fun parseCashHistoryDate(input: String): LocalDate? {
    if (input.length != 10) return null
    return try {
        LocalDate.parse(input)
    } catch (_: DateTimeParseException) {
        null
    }
}

internal data class CashHistoryPeriod(val start: LocalDate? = null, val end: LocalDate? = null) {
    val isValid: Boolean get() = start == null || end == null || start <= end

    fun includes(entryDate: String): Boolean {
        if (start == null && end == null) return true
        val date = parseCashHistoryDate(entryDate) ?: return false
        return (start == null || date >= start) && (end == null || date <= end)
    }

    fun label(): String = when {
        start != null && end != null -> "$start to $end"
        start != null -> "From $start"
        end != null -> "Through $end"
        else -> "All dates"
    }
}
