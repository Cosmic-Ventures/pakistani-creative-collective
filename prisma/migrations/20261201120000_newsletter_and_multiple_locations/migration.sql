CREATE TABLE "NewsletterSubscription" (
    "userId" TEXT NOT NULL,
    "optedIn" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "NewsletterSubscription_pkey" PRIMARY KEY ("userId")
);

CREATE TABLE "CreativeLocation" (
    "id" TEXT NOT NULL,
    "creativeId" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CreativeLocation_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "NewsletterSubscription" ADD CONSTRAINT "NewsletterSubscription_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CreativeLocation" ADD CONSTRAINT "CreativeLocation_creativeId_fkey"
    FOREIGN KEY ("creativeId") REFERENCES "Creative"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "NewsletterSubscription_optedIn_idx" ON "NewsletterSubscription"("optedIn");
CREATE UNIQUE INDEX "CreativeLocation_creativeId_value_key" ON "CreativeLocation"("creativeId", "value");
CREATE INDEX "CreativeLocation_creativeId_position_idx" ON "CreativeLocation"("creativeId", "position");
CREATE INDEX "CreativeLocation_value_idx" ON "CreativeLocation"("value");

-- Backfill the current single place. Fix the known seed values into the
-- catalog's canonical city/country labels; unfamiliar text remains untouched
-- for admins to normalize through the picker.
INSERT INTO "CreativeLocation" ("id", "creativeId", "value", "position", "createdAt")
SELECT 'legacy-' || c."id" || '-' || loc.ord::TEXT, c."id",
       CASE lower(trim(loc.value))
           WHEN 'lahore' THEN 'Lahore, Pakistan'
           WHEN 'london' THEN 'London, United Kingdom'
           WHEN 'toronto' THEN 'Toronto, Canada'
           ELSE trim(loc.value)
       END,
       loc.ord::INTEGER - 1, CURRENT_TIMESTAMP
FROM "Creative" c
CROSS JOIN LATERAL regexp_split_to_table(c."location", E'\\s+·\\s+') WITH ORDINALITY AS loc(value, ord)
WHERE c."location" IS NOT NULL AND c."location" <> '';
