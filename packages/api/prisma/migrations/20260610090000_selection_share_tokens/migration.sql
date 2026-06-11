-- Selection board public sharing controls.
ALTER TABLE "SelectionItem" ADD COLUMN "shareToken" TEXT;
ALTER TABLE "SelectionItem" ADD COLUMN "shareEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SelectionItem" ADD COLUMN "shareExpiresAt" DATETIME;

CREATE UNIQUE INDEX "SelectionItem_shareToken_key" ON "SelectionItem"("shareToken");
CREATE INDEX "SelectionItem_shareToken_idx" ON "SelectionItem"("shareToken");
