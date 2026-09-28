# Issue 04: Automated Tests & Verification

Status: implemented
Type: task

## Description

Create comprehensive unit and API integration tests verifying user-controlled placements, custom platform positions, device selections, and audience automation modes.

## Requirements

1. **Unit Tests in `tests/meta/ads-orchestrator-payloads.test.ts`**:
   - Verify manual placements compilation (e.g. Instagram Reels only, Mobile only).
   - Verify Advantage+ automatic placements (no position constraints sent to Meta).
   - Verify device platforms payload (`["mobile"]`, `["desktop"]`, `["mobile", "desktop"]`).
   - Verify audience automation mode (`0` vs `1`) and age constraints.

2. **Full Test Suite Run**:
   - Run `/home/raj/.bun/bin/bun test` across the test suite.
   - Run `npx tsc --noEmit` to verify type safety.
