ALTER TABLE "GenerationTask" ADD COLUMN "providerUsed" TEXT;
ALTER TABLE "GenerationTask" ADD COLUMN "externalJobId" TEXT;
ALTER TABLE "GenerationTask" ADD COLUMN "lockedAt" DATETIME;

ALTER TABLE "Image" ADD COLUMN "thumbPath" TEXT;
ALTER TABLE "Image" ADD COLUMN "previewPath" TEXT;
ALTER TABLE "Image" ADD COLUMN "width" INTEGER;
ALTER TABLE "Image" ADD COLUMN "height" INTEGER;
