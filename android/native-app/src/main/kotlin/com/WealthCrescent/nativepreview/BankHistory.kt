package com.WealthCrescent.nativepreview

import java.math.BigDecimal

internal data class SharedBankEntry(
    val date: String,
    val time: String,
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
