-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "amountCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'brl',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "stripeSessionid" TEXT,
    "stripePaymentIntentId" TEXT,
    "customerEmail" TEXT,
    "description" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Payment_stripeSessionid_key" ON "Payment"("stripeSessionid");

-- CreateIndex
CREATE INDEX "Payment_status_idx" ON "Payment"("status");
