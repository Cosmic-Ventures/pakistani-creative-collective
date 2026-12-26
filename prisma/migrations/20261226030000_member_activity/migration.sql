CREATE TABLE "MemberActivity" (
    "day" DATE NOT NULL,
    "member" TEXT NOT NULL,
    "logins" INTEGER NOT NULL DEFAULT 0,
    "directory" INTEGER NOT NULL DEFAULT 0,
    "profiles" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "MemberActivity_pkey" PRIMARY KEY ("day", "member")
);
ALTER TABLE "MemberActivity" ENABLE ROW LEVEL SECURITY;
