# Phase 3B release and owner closeout

**Status: COMPLETED / CLOSED.** Final UAT, mobile UX and production smoke results accepted by the owner on 14 December 2026 (Asia/Kuala_Lumpur). Production has entered real-world operational evaluation. Phase 4 has not started and requires further owner instructions.

Production: https://mohdhasnun.github.io/cuci-seat-kereta-admin/
Release: marketing-phase3b-v3.0.0

| Component | Release reference |
|---|---|
| Admin source | d867e5ccd9e4c2694730ebb663e4c79412dac225 |
| Worker source | 946c0ad3e9ecae386cc7a5dc390880c915621c88 |
| Deployed Worker | 8396d3ab-e80f-4ec5-b811-2c8346d6622c |

## Accepted scope and verification

Media-first Content Studio; optional media/text-only drafts; validated optional photo optimization; original file retention across platform handoffs; Facebook media+caption and Instagram/Threads copy-caption/share with fresh-gesture fallback; explicit per-platform owner-reported publication tracking; compact mobile dock and preserved desktop UI.

37 focused frontend tests, 33 release backend tests and TypeScript passed. Production HTML and ten changed runtime assets returned HTTPS200 and matched release source. Authentication rejection and Admin-origin CORS checks passed.

Authenticated production smoke passed: existing Firebase session reuse, private draft save/reload, main-caption copying, media preview and retention across platform tabs, correct enabled sharing controls, Draft-to-Planned-to-Draft Calendar synchronization, and mandatory actual-publication confirmation/cancellation safeguards. Existing booking/customer/payment records were not modified. One labelled private smoke-test draft was retained.

No real content was published during smoke testing. Native-app receipt uses the preceding owner-approved Pixel UAT evidence. A fake Published record was not created for the unpublished test draft; publication-write transactions were covered by the release tests. These scope limits are part of the accepted results, not pending acceptance blockers.

## Rollback checkpoint — retain unchanged

Tag in both repositories: rollback/marketing-phase3b-20261214.

| Component | Previous approved production reference |
|---|---|
| Admin | 33a56b3ee72e6cd94d273403c56f2c704518f4d9 |
| Worker source | 66d27dae9ac83c002c16c923a2be5961802945cd |
| Worker deployed version | 1c79dded-2065-4910-9cee-47397b6fe695 |

If rollback is instructed: revert the Admin release commit on main and push normally; restore the prior Worker version using the existing production configuration. Retain the additive marketing_publications/history tables and all saved records. No destructive down migration or force push.

## Preserved constraints

Phase 3A direct upload remains frozen; KV uploads and scheduled collection remain disabled. No production KV namespace or new infrastructure was introduced. Existing Firebase authorization and server-side secrets remain intact. Additional infrastructure cost: RM0 within existing Free quotas.

Preserve experiment/phase3-direct-upload-frozen-20261214 in both repositories, and backend docs/phase3-experimental-20261214/ with all findings, diagnostics, fixtures and unresolved-record evidence. No records are cleared by closeout.

This closeout updates documentation only. Further development, including Phase 4, is paused pending owner instructions.
