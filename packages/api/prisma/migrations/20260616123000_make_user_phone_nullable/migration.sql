PRAGMA foreign_keys=OFF;

CREATE TABLE "new_User" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "phone" TEXT,
    "nickname" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "pointsBalance" INTEGER NOT NULL DEFAULT 30,
    "frozenPoints" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "username" TEXT,
    "passwordHash" TEXT,
    "role" TEXT NOT NULL DEFAULT 'user'
);

INSERT INTO "new_User" (
    "id",
    "phone",
    "nickname",
    "status",
    "pointsBalance",
    "frozenPoints",
    "createdAt",
    "updatedAt",
    "username",
    "passwordHash",
    "role"
)
SELECT
    "id",
    "phone",
    "nickname",
    "status",
    "pointsBalance",
    "frozenPoints",
    "createdAt",
    "updatedAt",
    "username",
    "passwordHash",
    "role"
FROM "User";

DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";

CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
CREATE INDEX "User_phone_idx" ON "User"("phone");
CREATE INDEX "User_username_idx" ON "User"("username");
CREATE INDEX "User_role_idx" ON "User"("role");

PRAGMA foreign_keys=ON;
