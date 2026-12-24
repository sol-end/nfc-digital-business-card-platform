CREATE TYPE "Plan" AS ENUM ('FREE', 'PRO', 'BUSINESS');

CREATE TYPE "SubscriptionStatus" AS ENUM (
  'FREE',
  'INCOMPLETE',
  'TRIALING',
  'ACTIVE',
  'PAST_DUE',
  'CANCELED',
  'UNPAID'
);

CREATE TABLE "Subscription" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "plan" "Plan" NOT NULL DEFAULT 'FREE',
  "status" "SubscriptionStatus" NOT NULL DEFAULT 'FREE',
  "stripeCustomerId" TEXT,
  "stripeSubscriptionId" TEXT,
  "currentPeriodStart" TIMESTAMP(3),
  "currentPeriodEnd" TIMESTAMP(3),
  "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Subscription_userId_key"
ON "Subscription"("userId");

CREATE UNIQUE INDEX "Subscription_stripeCustomerId_key"
ON "Subscription"("stripeCustomerId");

CREATE UNIQUE INDEX "Subscription_stripeSubscriptionId_key"
ON "Subscription"("stripeSubscriptionId");

CREATE INDEX "Subscription_plan_status_idx"
ON "Subscription"("plan", "status");

ALTER TABLE "Subscription"
ADD CONSTRAINT "Subscription_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "Subscription" (
  "id",
  "userId",
  "plan",
  "status",
  "createdAt",
  "updatedAt"
)
SELECT
  gen_random_uuid(),
  "id",
  'FREE',
  'FREE',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "User";
