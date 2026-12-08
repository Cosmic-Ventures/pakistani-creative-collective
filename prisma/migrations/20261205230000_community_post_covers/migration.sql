BEGIN;

CREATE TABLE "PostCover" (
    "postId" TEXT NOT NULL,
    "contents" BYTEA NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "alt" TEXT NOT NULL,

    CONSTRAINT "PostCover_pkey" PRIMARY KEY ("postId"),
    CONSTRAINT "PostCover_postId_fkey" FOREIGN KEY ("postId")
      REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

ALTER TABLE "PostCover" ENABLE ROW LEVEL SECURITY;

COMMIT;
