package com.WealthCrescent.nativepreview

import java.math.BigDecimal
import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.assertFalse
import org.junit.Test

class CashLedgerTest {

    @Test
    fun exportsLegacyDeviceCashAsSeparateRecoveryArchive() {
        val entry = CashEntry(
            id = "legacy-entry",
            description = "Cash \"box\"\nnotes",
            amount = BigDecimal("-12.50"),
            date = LocalDate.of(2026, 12, 7),
        )
        val json = encodeLegacyCashRecovery(listOf(entry), "2026-12-07T00:00:00Z")

        assertTrue(json.contains("\"scope\":\"legacy-device-recovery\""))
        assertTrue(json.contains("\"id\":\"legacy-entry\""))
        assertTrue(json.contains("\"description\":\"Cash \\\"box\\\"\\nnotes\""))
        assertTrue(json.contains("\"amount\":\"-12.50\""))
        assertTrue(json.contains("\"date\":\"2026-12-07\""))
        assertFalse(json.contains("\"uid\""))
    }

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
