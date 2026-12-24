-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "lastStripeEventCreatedAt" TIMESTAMP(3),
ALTER COLUMN "id" DROP DEFAULT;

-- CreateTable
CREATE TABLE "StripeWebhookEvent" (
    "id" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "stripeCreatedAt" TIMESTAMP(3) NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StripeWebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StripeWebhookEvent_eventType_processedAt_idx" ON "StripeWebhookEvent"("eventType", "processedAt");
