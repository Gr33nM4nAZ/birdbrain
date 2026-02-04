

# Plan: Fix QR Code Generation - Add EGG_COLLECTION to Database Constraint

## Problem Identified

The `qr_codes` table has a CHECK constraint that restricts `asset_type` values:

```sql
CHECK (asset_type = ANY (ARRAY[
  'NESTING_BOX', 'HOUSING', 'BIRD', 'FLOCK', 
  'INCUBATOR', 'BROODER', 'FEED_STATION', 'WATER_STATION'
]))
```

The new `EGG_COLLECTION` type is **not in this list**, causing all inserts to fail with a constraint violation.

## Solution

Run a database migration to update the CHECK constraint to include the new asset type.

## Database Migration

```sql
-- Drop the existing constraint
ALTER TABLE qr_codes DROP CONSTRAINT qr_codes_asset_type_check;

-- Add updated constraint with EGG_COLLECTION
ALTER TABLE qr_codes ADD CONSTRAINT qr_codes_asset_type_check 
CHECK (asset_type = ANY (ARRAY[
  'NESTING_BOX'::text, 
  'HOUSING'::text, 
  'BIRD'::text, 
  'FLOCK'::text, 
  'INCUBATOR'::text, 
  'BROODER'::text, 
  'FEED_STATION'::text, 
  'WATER_STATION'::text,
  'EGG_COLLECTION'::text
]));
```

## Changes Summary

| Change | Details |
|--------|---------|
| Database Migration | Add `EGG_COLLECTION` to the asset_type CHECK constraint |

## Result

After this migration:
1. QR code generation for egg collection will work
2. The Housing page's "Egg Collection QR" button will successfully create QR codes
3. The scan handler logic will properly route users to egg collection duties

