package com.WealthCrescent.nativepreview

import org.junit.Assert.assertEquals
import org.junit.Test

class BankHistoryTest {
    @Test
    fun openingBalanceAndSignedRowsMatchWebBuckets() {
        val rows = listOf(entry("20.10"), entry("-5.25"), entry("-7.50", pending = true), entry("2.00", pending = true))
        assertEquals(
            SharedBankBalances("114.85".toBigDecimal(), "-5.50".toBigDecimal()),
            sharedBankBalances("100.00".toBigDecimal(), rows),
        )
    }

    @Test
    fun noTransactionsPreservesOpeningBalance() {
        val opening = "-12.34".toBigDecimal()
        assertEquals(SharedBankBalances(opening, "0".toBigDecimal()), sharedBankBalances(opening, emptyList()))
    }

    private fun entry(amount: String, pending: Boolean = false) =
        SharedBankEntry("2026-11-30", "", "Fixture", amount.toBigDecimal(), pending)
}
