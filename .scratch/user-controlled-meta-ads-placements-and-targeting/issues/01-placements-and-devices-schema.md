# Issue 01: Placements & Device Delivery Schema & API Contract

Status: implemented
Type: task

## Description

Update the Meta Ads API contract and data types to accept user-defined publisher platforms, placement positions, device targets, and targeting automation modes without setting internal defaults.

## Requirements

1. **Type Definitions**:
   - Define interfaces for placement configuration:
     - `placementType`: `"AUTOMATIC"` | `"MANUAL"`
     - `publisherPlatforms`: `Array<"facebook" | "instagram" | "messenger" | "audience_network">`
     - `facebookPositions`: `Array<"feed" | "story" | "facebook_reels" | "marketplace" | "right_hand_column" | "search" | "instream_video">`
     - `instagramPositions`: `Array<"stream" | "story" | "reels" | "explore" | "explore_home" | "search">`
     - `messengerPositions`: `Array<"messenger_home" | "story">`
     - `devicePlatforms`: `Array<"mobile" | "desktop">`
     - `advantageAudience`: `0` | `1`

2. **API Route Update (`app/api/whatsapp/ads/route.ts`)**:
   - Accept and forward all placement, device, and audience automation parameters from the request body to the orchestrator pipeline.
