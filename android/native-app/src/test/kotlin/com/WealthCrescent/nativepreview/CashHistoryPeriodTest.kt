package com.WealthCrescent.nativepreview

import java.time.LocalDate
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CashHistoryPeriodTest {
    private val start = LocalDate.parse("2024-02-28")
    private val end = LocalDate.parse("2024-02-29")

    @Test
    fun includesBothBoundaryDates() {
        val period = CashHistoryPeriod(start, end)
        assertTrue(period.isValid)
        assertTrue(period.includes("2024-02-28"))
        assertTrue(period.includes("2024-02-29"))
        assertFalse(period.includes("2024-02-27"))
        assertFalse(period.includes("2024-03-01"))
    }

    @Test
    fun supportsOpenEndedAndUnfilteredHistory() {
        assertTrue(CashHistoryPeriod(start = start).includes("2024-03-01"))
        assertFalse(CashHistoryPeriod(start = start).includes("2024-02-27"))
        assertTrue(CashHistoryPeriod(end = end).includes("2024-02-27"))
        assertFalse(CashHistoryPeriod(end = end).includes("2024-03-01"))
        assertTrue(CashHistoryPeriod().includes("legacy"))
        assertFalse(CashHistoryPeriod(end = end).includes("legacy"))
    }

    @Test
    fun rejectsInvalidDatesAndReversedBounds() {
        assertNull(parseCashHistoryDate("2026-02-29"))
        assertNull(parseCashHistoryDate("2026-2-01"))
        assertFalse(CashHistoryPeriod(end, start).isValid)
    }
}
