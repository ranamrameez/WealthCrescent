package com.WealthCrescent.nativepreview

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class CashLedgerTest {
    @Test
    fun acceptsExactPositiveAmounts() {
        assertEquals(BigDecimal("12.30"), parseCashAmount("12,3"))
        assertEquals(BigDecimal("0.01"), parseCashAmount(" 0.01 "))
    }

    @Test
    fun rejectsInvalidAndAmbiguousAmounts() {
        for (amount in listOf("", "0", "-1", "1e2", "1,000", "0.001", "1.2.3", "9999999999999")) {
            assertNull(amount, parseCashAmount(amount))
        }
    }

    @Test
    fun netsMoneyInAndMoneyOutExactly() {
        val date = LocalDate.of(2026, 11, 29)
        val entries = listOf(
            CashEntry("in", "Deposit", BigDecimal("100.10"), date),
            CashEntry("out", "Groceries", BigDecimal("-26.25"), date),
        )
        assertEquals("QAR 73.85", formatCash(entries.cashBalance()))
        assertEquals("QAR 0.00", formatCash(emptyList<CashEntry>().cashBalance()))
    }
}
