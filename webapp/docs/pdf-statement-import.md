# Bank PDF statement import

From an individual bank account’s transaction actions, choose **Import transactions** and select a CSV or text-based PDF. Review the date, description and amount columns and the duplicate summary before confirming.

PDF processing runs on the device. It accepts selectable-text tables headed Date, Description (or Narration or Details), and Amount, with one transaction per line and headings repeated on transaction pages. Use ISO dates or a named month and a single signed amount column. An optional Balance column is read separately and excluded from the transaction amount.\n\nUBL-style statements are also supported when their repeated table headings are Date, Particulars, Inst. No., Debit, Credit and Balance. The importer combines wrapped Particulars lines, converts Debit to a negative amount and Credit to a positive amount, skips the opening-balance row, and excludes the running Balance and instrument-number columns from imported transactions. Each transaction must contain exactly one non-zero Debit or Credit.\n\nScanned or password-protected PDFs and layouts outside these selectable-text table structures still need a CSV export.

A synthetic PDF smoke check confirmed text extraction. Focused regressions cover numeric precision, positioning, and unsupported formats. No private statements were used.
