ALTER TABLE "business_credentials" ADD COLUMN IF NOT EXISTS "selected_catalog_id" varchar(255);
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'business_credentials' AND column_name = 'catalog_id'
  ) THEN
    UPDATE "business_credentials" 
    SET "selected_catalog_id" = "catalog_id" 
    WHERE "selected_catalog_id" IS NULL AND "catalog_id" IS NOT NULL;
  END IF;
END $$;
