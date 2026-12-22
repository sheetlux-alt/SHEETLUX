# Printing agent protocol

The agent runs on the shop computer. It makes outbound HTTPS requests only. No inbound
port, no port forwarding, no service-role key.

Base URL: `https://sheetlux.in` (or your deployment).

## Pairing

`POST /api/agent/pair` — no auth header.

```json
{
  "code": "K7M2PQ9R",
  "device_name": "Shop-PC-1",
  "device_uid": "shop-pc-1-001122334455",
  "agent_version": "0.1.0",
  "printers": [{ "name": "Xerox WorkCentre 3025", "driver": "Xerox", "is_default": true }]
}
```

Response (shown once, never retrievable again):

```json
{ "device_id": "uuid", "shop_id": "uuid", "token": "slx_...", "message": "Store this token securely." }
```

Rules:

- The code comes from Partner Desk → Printer devices and expires after 15 minutes.
- A code works once. The device token is stored as a SHA-256 hash with a server pepper.
- Re-pairing the same `device_uid` replaces the token. Revoking a device sets `revoked_at`.

## Authentication

Every other call sends `Authorization: Bearer slx_...`.

## Heartbeat

`POST /api/agent/heartbeat`

```json
{ "agent_version": "0.1.0", "printers": [{ "name": "Xerox 3025", "driver": "Xerox", "is_default": true }] }
```

Response: `{ "ok": true, "shop": "Shop name", "queued_jobs": 1 }`.
The device is marked `online` and `last_seen_at` updates. Run every 30 seconds.

## Claim a job

`GET /api/agent/jobs`

Claims at most one queued job for the device's shop. The claim is atomic:

```sql
... where id in (select id from print_jobs where shop_id = device.shop_id and status = 'queued'
                 order by created_at limit 1 for update skip locked)
```

Two agents can never receive the same job.

Response:

```json
{
  "job": {
    "id": "uuid",
    "order_id": "uuid",
    "order_number": "SL-260101-AB12CD",
    "attempts": 1,
    "printer": "Xerox WorkCentre 3025",
    "documents": [{ "file_name": "report.pdf", "mime_type": "application/pdf", "page_count": 12,
                    "download_url": "https://...", "expires_in": 600 }],
    "items": [{ "file_name": "report.pdf", "page_count": 12, "selected_pages": 12, "copies": 2,
                "paper_size": "A4", "colour": "bw", "sides": "double", "page_layout": 1,
                "orientation": "portrait" }]
  }
}
```

`documents` and `items` are aligned by index. Document URLs expire in 10 minutes.

## Report status

`POST /api/agent/jobs/{job_id}/status`

```json
{ "status": "spooled", "error": null }
```

Allowed: `downloading`, `rendered`, `spooled`, `printing`, `completed`, `failed`.

The SQL function checks that the job belongs to the calling device.

Side effects:

| Status | Effect |
| --- | --- |
| `spooled` | Order becomes `printing` |
| `completed` | Order becomes `completed`; commission ledger entry is marked settled |
| `failed` | Shop and admin notifications; the job can be retried from the print queue |

## Duplicate printing

- `print_jobs` has a partial unique index: one active job per order.
- The unique index plus `SKIP LOCKED` claim prevents double printing.
- A finished job does not block a deliberate retry, which creates a new row or resets a
  failed one.

## Agent printing adapters

1. **SumatraPDF** (`sumatra_path` configured). Applies copies, colour/monochrome, duplex,
   pages per sheet and page range through `-print-settings`. This is the recommended path
   for real print settings.
2. **Windows shell print** (`os.startfile(path, "print")`). Works without extra software,
   but the printer driver decides colour, duplex and copies. The agent reports that the
   settings were not applied instead of pretending they were.

Driver-level accuracy depends on the installed Xerox driver. Test each printer model once.

If the Windows print spooler accepts a job and the paper jams, no software can know. The
agent reports what Windows reports. Shop staff then use the order status controls.

## File formats

The agent receives PDF and image jobs. Office formats are not accepted at upload; the shop
or buyer must export to PDF first. This keeps the pipeline reliable.
