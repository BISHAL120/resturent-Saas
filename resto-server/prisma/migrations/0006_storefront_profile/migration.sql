-- Branch storefront profile: contact details, hours, links and featured items.

ALTER TABLE "Branch"
  ADD COLUMN "description" TEXT,
  ADD COLUMN "address" TEXT,
  ADD COLUMN "phone" TEXT,
  ADD COLUMN "email" TEXT,
  ADD COLUMN "logoUrl" TEXT,
  ADD COLUMN "bannerUrl" TEXT,
  ADD COLUMN "openingHours" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "socialLinks" JSONB NOT NULL DEFAULT '{}';

ALTER TABLE "MenuItem"
  ADD COLUMN "featured" BOOLEAN NOT NULL DEFAULT false;
