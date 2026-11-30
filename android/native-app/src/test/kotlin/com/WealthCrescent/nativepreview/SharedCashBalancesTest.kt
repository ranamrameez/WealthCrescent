package com.WealthCrescent.nativepreview

import org.junit.Assert.assertEquals
import org.junit.Test

class SharedCashBalancesTest {
    @Test
    fun totalsUseSignedAmountsAndKeepPendingAndCurrenciesSeparate() {
        val balances = sharedCashBalances(listOf(
            CashBalanceMovement("QAR", "100.15".toBigDecimal(), deposit = true, pending = false),
            CashBalanceMovement("QAR", "20.10".toBigDecimal(), deposit = false, pending = false),
            CashBalanceMovement("QAR", "1.25".toBigDecimal(), deposit = false, pending = true),
            CashBalanceMovement("USD", "3.05".toBigDecimal(), deposit = true, pending = true),
        ))
        assertEquals(
            mapOf(
                "QAR" to SharedCashBalance("80.05".toBigDecimal(), "-1.25".toBigDecimal()),
                "USD" to SharedCashBalance(pending = "3.05".toBigDecimal()),
            ),
            balances,
        )
        assertEquals(emptyMap<String, SharedCashBalance>(), sharedCashBalances(emptyList()))
    }
}
