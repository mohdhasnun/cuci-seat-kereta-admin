# Development roadmap

Updated: 14 December 2026 (Asia/Kuala_Lumpur).

| Workstream | Status | Direction |
|---|---|---|
| Phase 1: read-only Marketing Hub | Complete, in production | Preserve existing Meta integrations and Threads Insights fallback. |
| Phase 2: drafts and Content Calendar | Complete, in production | Preserve autosave, recovery, owner authorization and existing records. |
| Phase 3A: direct-upload experiments | Frozen; unresolved findings retained | No further transport/CPU experiments or KV reactivation authorized. |
| Phase 3B: Hybrid Publishing | Complete; final owner acceptance received | Production operational evaluation only. |
| Google Business Profile | Pending approval, case 6-7013000041683 | Existing pending state retained; no new implementation authorized. |
| Phase 4 / additional features | Not authorized; not started | Await further owner instructions. No inferred backlog commitments. |

## Current operating stage

Use the approved production release in real-world operations. Owner observations may be recorded for later review; no automatic monitoring, background work, feature implementation or deployment is initiated by this roadmap.

Original files remain on-device and may require reselection after reload. Native sharing does not confirm publication; confirmation remains explicit and owner-reported. Direct upload, KV upload and automated publishing remain disabled.

## Preserved evidence and rollback

The release tag remains marketing-phase3b-v3.0.0; rollback tag in both repositories remains rollback/marketing-phase3b-20261214. See the [release record](docs/releases/marketing-phase3b-v3.0.0.md) for exact commits and Worker versions.

Phase 3A remains on experiment/phase3-direct-upload-frozen-20261214 in both existing repositories. Preserve the backend archive docs/phase3-experimental-20261214/, including test results, diagnostics, fixtures and unresolved-record evidence. No cleanup, deletion, record clearing or restart of experiments is authorized.
