package com.WealthCrescent.nativepreview

import java.math.BigDecimal

internal data class SharedBankEntry(
    val date: String,
    val serialNumber: Long,
    val description: String,
    val amount: BigDecimal,
    val pending: Boolean,
)

internal data class SharedBankBalances(val cleared: BigDecimal, val pending: BigDecimal)

internal fun sharedBankBalances(
    opening: BigDecimal,
    entries: List<SharedBankEntry>,
): SharedBankBalances {
    var cleared = opening
    var pending = BigDecimal.ZERO
    for (entry in entries) {
        if (entry.pending) pending += entry.amount else cleared += entry.amount
    }
    return SharedBankBalances(cleared, pending)
}

internal fun newestBankEntries(entries: List<SharedBankEntry>): List<SharedBankEntry> =
    entries.sortedWith(compareByDescending<SharedBankEntry> { it.date }.thenByDescending { it.serialNumber })

internal fun bankSignedAmount(input: String, deposit: Boolean): Double? {
    val value = input.trim().toBigDecimalOrNull()?.toDouble()?.takeIf { it.isFinite() && it > 0 }
        ?: return null
    return if (deposit) value else -value
}
