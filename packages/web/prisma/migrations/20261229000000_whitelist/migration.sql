-- AlterTable
ALTER TABLE `plugin_instances` ADD COLUMN `whitelistEnabled` BOOLEAN NULL;

-- CreateTable
CREATE TABLE `whitelist` (
    `playerUuid` CHAR(36) NOT NULL,
    `username` VARCHAR(32) NOT NULL,
    `whitelisted` BOOLEAN NOT NULL,
    `revision` INTEGER NOT NULL DEFAULT 1,
    `changedBy` VARCHAR(64) NULL,
    `changedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `appliedAt` DATETIME(3) NULL,
    `error` VARCHAR(255) NULL,

    INDEX `whitelist_appliedAt_idx`(`appliedAt`),
    PRIMARY KEY (`playerUuid`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable
ALTER TABLE `staff_users` ADD COLUMN `canWhitelist` BOOLEAN NOT NULL DEFAULT false;
