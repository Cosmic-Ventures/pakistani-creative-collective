CREATE TABLE "AdminFactor" (
    "userId" TEXT PRIMARY KEY,
    "encryptedSeed" TEXT NOT NULL,
    "lastStep" INTEGER NOT NULL,
    "sessionId" TEXT,
    "activeAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE "AdminFactor" ENABLE ROW LEVEL SECURITY;

CREATE TABLE "SecurityEvent" (
    "id" TEXT PRIMARY KEY,
    "actor" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "target" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "SecurityEvent_createdAt_idx" ON "SecurityEvent"("createdAt");
ALTER TABLE "SecurityEvent" ENABLE ROW LEVEL SECURITY;
