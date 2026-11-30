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

    @Test
    fun newestEntriesFollowWebDateAndSerialOrder() {
        val earlier = entry("1").copy(date = "2026-11-29", serialNumber = 9)
        val first = entry("2").copy(serialNumber = 2)
        val second = entry("2").copy(serialNumber = 3)
        assertEquals(listOf(second, first, earlier), newestBankEntries(listOf(earlier, first, second)))
    }

    @Test
    fun manualAmountUsesDirectionAndRejectsInvalidValues() {
        assertEquals(12.34, bankSignedAmount(" 12.34 ", true))
        assertEquals(-12.34, bankSignedAmount("12.34", false))
        listOf("", "-1", "0", "NaN", "1e500", "1e-500").forEach {
            assertEquals(null, bankSignedAmount(it, true))
        }
    }

    private fun entry(amount: String, pending: Boolean = false) =
        SharedBankEntry("2026-11-30", 0, "Fixture", amount.toBigDecimal(), pending)
}
