# Backend operational logs

The standalone server writes one JSON line per completed request to the configured account-summary route. Each line contains the fixed event name `account_summary_request`, HTTP `status`, and the rounded elapsed time in `durationMs`. Use the status and duration to monitor API failures and latency. Health polling does not produce these log entries.

The event payload excludes headers, request URLs, query strings, response payloads, and error objects. A reverse proxy or hosting platform has its own access log configuration.

[PR #176](https://github.com/ranamrameez/WealthCrescent/pull/176) verifies event fields for successful, unauthorized, and unavailable responses.
