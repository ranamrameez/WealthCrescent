package com.WealthCrescent.nativepreview

import java.math.BigDecimal

internal data class CashBalanceMovement(
    val currency: String,
    val amount: BigDecimal,
    val deposit: Boolean,
    val pending: Boolean,
)

internal data class SharedCashBalance(
    val cleared: BigDecimal = BigDecimal.ZERO,
    val pending: BigDecimal = BigDecimal.ZERO,
)

internal fun sharedCashBalances(movements: Iterable<CashBalanceMovement>): Map<String, SharedCashBalance> {
    val balances = sortedMapOf<String, SharedCashBalance>()
    for (movement in movements) {
        val previous = balances[movement.currency] ?: SharedCashBalance()
        val signed = if (movement.deposit) movement.amount else movement.amount.negate()
        balances[movement.currency] = if (movement.pending) {
            previous.copy(pending = previous.pending + signed)
        } else {
            previous.copy(cleared = previous.cleared + signed)
        }
    }
    return balances
}
