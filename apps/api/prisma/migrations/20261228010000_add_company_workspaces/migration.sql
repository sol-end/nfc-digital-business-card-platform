-- Company workspace foundation. Existing individual cards and users remain intact.
CREATE TYPE "CompanyRole" AS ENUM ('OWNER', 'ADMIN', 'MANAGER', 'EMPLOYEE');
CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED');
CREATE TYPE "PlatformRole" AS ENUM ('USER', 'PLATFORM_ADMIN');

ALTER TABLE "User" ADD COLUMN "platformRole" "PlatformRole" NOT NULL DEFAULT 'USER';
ALTER TABLE "BusinessCard" ADD COLUMN "companyId" UUID, ADD COLUMN "assignedToUserId" UUID;

CREATE TABLE "Company" (
  "id" UUID NOT NULL, "name" TEXT NOT NULL, "slug" TEXT NOT NULL,
  "ownerId" UUID NOT NULL, "includedSeats" INTEGER NOT NULL DEFAULT 10,
  "additionalSeats" INTEGER NOT NULL DEFAULT 0, "branding" JSONB,
  "stripeCustomerId" TEXT, "stripeSubscriptionId" TEXT,
  "stripeSeatSubscriptionId" TEXT, "lastStripeSeatEventCreatedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Company_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Company_seat_counts_check" CHECK ("includedSeats" >= 1 AND "additionalSeats" >= 0)
);
CREATE TABLE "CompanyMembership" (
  "id" UUID NOT NULL, "companyId" UUID NOT NULL, "userId" UUID NOT NULL,
  "role" "CompanyRole" NOT NULL DEFAULT 'EMPLOYEE', "department" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CompanyMembership_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CompanyInvitation" (
  "id" UUID NOT NULL, "companyId" UUID NOT NULL, "email" TEXT NOT NULL,
  "role" "CompanyRole" NOT NULL DEFAULT 'EMPLOYEE', "tokenHash" TEXT NOT NULL,
  "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
  "expiresAt" TIMESTAMP(3) NOT NULL, "invitedById" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CompanyInvitation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Company_slug_key" ON "Company"("slug");
CREATE UNIQUE INDEX "Company_stripeCustomerId_key" ON "Company"("stripeCustomerId");
CREATE UNIQUE INDEX "Company_stripeSubscriptionId_key" ON "Company"("stripeSubscriptionId");
CREATE UNIQUE INDEX "Company_stripeSeatSubscriptionId_key" ON "Company"("stripeSeatSubscriptionId");
CREATE UNIQUE INDEX "Company_ownerId_key" ON "Company"("ownerId");
CREATE INDEX "Company_ownerId_idx" ON "Company"("ownerId");
CREATE UNIQUE INDEX "CompanyMembership_companyId_userId_key" ON "CompanyMembership"("companyId", "userId");
CREATE INDEX "CompanyMembership_userId_role_idx" ON "CompanyMembership"("userId", "role");
CREATE INDEX "CompanyMembership_companyId_department_idx" ON "CompanyMembership"("companyId", "department");
CREATE UNIQUE INDEX "CompanyInvitation_tokenHash_key" ON "CompanyInvitation"("tokenHash");
CREATE INDEX "CompanyInvitation_companyId_email_status_idx" ON "CompanyInvitation"("companyId", "email", "status");
CREATE INDEX "CompanyInvitation_email_status_idx" ON "CompanyInvitation"("email", "status");
CREATE INDEX "CompanyInvitation_companyId_status_idx" ON "CompanyInvitation"("companyId", "status");
CREATE INDEX "BusinessCard_companyId_idx" ON "BusinessCard"("companyId");
CREATE INDEX "BusinessCard_assignedToUserId_idx" ON "BusinessCard"("assignedToUserId");
CREATE INDEX "BusinessCard_companyId_assignedToUserId_isActive_idx" ON "BusinessCard"("companyId", "assignedToUserId", "isActive");

ALTER TABLE "Company" ADD CONSTRAINT "Company_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CompanyMembership" ADD CONSTRAINT "CompanyMembership_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyMembership" ADD CONSTRAINT "CompanyMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompanyInvitation" ADD CONSTRAINT "CompanyInvitation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BusinessCard" ADD CONSTRAINT "BusinessCard_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BusinessCard" ADD CONSTRAINT "BusinessCard_assignedToUserId_fkey" FOREIGN KEY ("assignedToUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Product feedback and platform-owner review queue.
CREATE TYPE "FeedbackCategory" AS ENUM ('FEATURE_REQUEST', 'BUG_REPORT', 'GENERAL');
CREATE TYPE "FeedbackStatus" AS ENUM ('NEW', 'REVIEWED', 'PLANNED', 'RESOLVED');
CREATE TABLE "ProductFeedback" (
  "id" UUID NOT NULL, "userId" UUID NOT NULL, "rating" INTEGER NOT NULL,
  "category" "FeedbackCategory" NOT NULL DEFAULT 'GENERAL', "comment" TEXT,
  "status" "FeedbackStatus" NOT NULL DEFAULT 'NEW',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProductFeedback_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ProductFeedback_rating_check" CHECK ("rating" BETWEEN 1 AND 5)
);
CREATE INDEX "ProductFeedback_status_createdAt_idx" ON "ProductFeedback"("status", "createdAt");
CREATE INDEX "ProductFeedback_rating_createdAt_idx" ON "ProductFeedback"("rating", "createdAt");
ALTER TABLE "ProductFeedback" ADD CONSTRAINT "ProductFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
