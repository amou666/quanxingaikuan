-- CreateTable
CREATE TABLE "User" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "phone" TEXT NOT NULL,
    "nickname" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "pointsBalance" INTEGER NOT NULL DEFAULT 30,
    "frozenPoints" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "StyleProject" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "folderPath" TEXT,
    "coverImageId" TEXT,
    "rootImageId" TEXT,
    "category" TEXT,
    "material" TEXT,
    "styleNo" TEXT,
    "season" TEXT,
    "workflowStatus" TEXT,
    "tags" TEXT,
    "activeReferenceImageId" TEXT,
    "workbenchState" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StyleProject_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "StyleProject_coverImageId_fkey" FOREIGN KEY ("coverImageId") REFERENCES "Image" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "StyleProject_rootImageId_fkey" FOREIGN KEY ("rootImageId") REFERENCES "Image" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PointsTransaction" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "userId" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "relatedTaskId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PointsTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GenerationTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "feature" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "material" TEXT,
    "salesGoal" TEXT,
    "requirements" TEXT,
    "generationOptions" TEXT,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "pointsCost" INTEGER NOT NULL,
    "referenceImageId" TEXT NOT NULL,
    "secondaryImageId" TEXT,
    "styleProjectId" TEXT,
    "analysisResult" TEXT,
    "generatedPrompt" TEXT,
    "resultImageId" TEXT,
    "modelUsed" TEXT,
    "errorMessage" TEXT,
    "generatedVariants" TEXT,
    "genderGroup" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "GenerationTask_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "GenerationTask_styleProjectId_fkey" FOREIGN KEY ("styleProjectId") REFERENCES "StyleProject" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "GenerationTask_referenceImageId_fkey" FOREIGN KEY ("referenceImageId") REFERENCES "Image" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "GenerationTask_secondaryImageId_fkey" FOREIGN KEY ("secondaryImageId") REFERENCES "Image" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "GenerationTask_resultImageId_fkey" FOREIGN KEY ("resultImageId") REFERENCES "Image" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Image" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "originalName" TEXT,
    "filePath" TEXT NOT NULL,
    "category" TEXT,
    "analysisResult" TEXT,
    "sourceTaskId" TEXT,
    "styleProjectId" TEXT,
    "role" TEXT,
    "mimeType" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Image_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Image_styleProjectId_fkey" FOREIGN KEY ("styleProjectId") REFERENCES "StyleProject" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ModelConfig" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "costPerCall" INTEGER NOT NULL DEFAULT 0,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "OptionConfig" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "type" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "category" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "FeaturePricing" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "featureKey" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "description" TEXT,
    "pointsCost" INTEGER NOT NULL DEFAULT 1,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "updatedBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SelectionItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "imageId" TEXT NOT NULL,
    "styleProjectId" TEXT,
    "sourceTaskId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'candidate',
    "decisionTag" TEXT,
    "note" TEXT,
    "scoreResult" TEXT,
    "costRiskResult" TEXT,
    "listingContent" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SelectionItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SelectionItem_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "Image" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SelectionItem_styleProjectId_fkey" FOREIGN KEY ("styleProjectId") REFERENCES "StyleProject" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CompetitorAnalysis" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "selectionItemId" TEXT NOT NULL,
    "competitorImageId" TEXT,
    "competitorImageUrl" TEXT,
    "competitorNotes" TEXT,
    "result" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompetitorAnalysis_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CompetitorAnalysis_selectionItemId_fkey" FOREIGN KEY ("selectionItemId") REFERENCES "SelectionItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CompetitorAnalysis_competitorImageId_fkey" FOREIGN KEY ("competitorImageId") REFERENCES "Image" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SampleTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "selectionItemId" TEXT NOT NULL,
    "styleProjectId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'todo',
    "factoryName" TEXT,
    "quoteAmount" TEXT,
    "dueDate" DATETIME,
    "notes" TEXT,
    "packageSnapshot" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SampleTask_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SampleTask_selectionItemId_fkey" FOREIGN KEY ("selectionItemId") REFERENCES "SelectionItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SampleTask_styleProjectId_fkey" FOREIGN KEY ("styleProjectId") REFERENCES "StyleProject" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

-- CreateIndex
CREATE INDEX "User_phone_idx" ON "User"("phone");

-- CreateIndex
CREATE INDEX "StyleProject_userId_updatedAt_idx" ON "StyleProject"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "PointsTransaction_userId_createdAt_idx" ON "PointsTransaction"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "PointsTransaction_action_idx" ON "PointsTransaction"("action");

-- CreateIndex
CREATE INDEX "GenerationTask_userId_createdAt_idx" ON "GenerationTask"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "GenerationTask_styleProjectId_idx" ON "GenerationTask"("styleProjectId");

-- CreateIndex
CREATE INDEX "GenerationTask_status_idx" ON "GenerationTask"("status");

-- CreateIndex
CREATE INDEX "GenerationTask_feature_idx" ON "GenerationTask"("feature");

-- CreateIndex
CREATE INDEX "Image_userId_type_idx" ON "Image"("userId", "type");

-- CreateIndex
CREATE INDEX "Image_styleProjectId_createdAt_idx" ON "Image"("styleProjectId", "createdAt");

-- CreateIndex
CREATE INDEX "OptionConfig_type_sortOrder_idx" ON "OptionConfig"("type", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "OptionConfig_type_key_key" ON "OptionConfig"("type", "key");

-- CreateIndex
CREATE UNIQUE INDEX "FeaturePricing_featureKey_key" ON "FeaturePricing"("featureKey");

-- CreateIndex
CREATE INDEX "FeaturePricing_isEnabled_sortOrder_idx" ON "FeaturePricing"("isEnabled", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "SelectionItem_userId_imageId_key" ON "SelectionItem"("userId", "imageId");

-- CreateIndex
CREATE INDEX "SelectionItem_userId_updatedAt_idx" ON "SelectionItem"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "SelectionItem_styleProjectId_updatedAt_idx" ON "SelectionItem"("styleProjectId", "updatedAt");

-- CreateIndex
CREATE INDEX "SelectionItem_status_idx" ON "SelectionItem"("status");

-- CreateIndex
CREATE INDEX "CompetitorAnalysis_userId_createdAt_idx" ON "CompetitorAnalysis"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "CompetitorAnalysis_selectionItemId_createdAt_idx" ON "CompetitorAnalysis"("selectionItemId", "createdAt");

-- CreateIndex
CREATE INDEX "SampleTask_userId_updatedAt_idx" ON "SampleTask"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "SampleTask_selectionItemId_idx" ON "SampleTask"("selectionItemId");

-- CreateIndex
CREATE INDEX "SampleTask_status_idx" ON "SampleTask"("status");
