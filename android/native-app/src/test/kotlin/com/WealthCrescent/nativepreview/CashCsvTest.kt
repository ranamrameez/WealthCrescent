package com.WealthCrescent.nativepreview

import java.io.StringWriter
import org.junit.Assert.assertEquals
import org.junit.Test

class CashCsvTest {
    @Test
    fun writesNativeAmountsStatusesAndEscapedTitles() {
        val output = StringWriter()
        output.writeCashCsv(listOf(
            CashCsvRow("2026-11-30", "12:45", "Cash, \"wallet\"\nnote", "QAR", "4.125", false, true),
            CashCsvRow("2026-11-29", "", "  =1+1", "PKR", "25", true, false),
        ))
        assertEquals(
            "Date,Time,Title,Currency,Amount,Direction,Status\r\n" +
                "\"2026-11-30\",\"12:45\",\"Cash, \"\"wallet\"\"\nnote\",\"QAR\",\"4.125\",\"OUT\",\"Pending\"\r\n" +
                "\"2026-11-29\",\"\",\"'  =1+1\",\"PKR\",\"25\",\"IN\",\"Cleared\"\r\n",
            output.toString(),
        )
    }
}
