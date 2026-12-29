-- The Discord message with the Apply button: written by the website, posted by the VoidApply plugin.

-- CreateTable
CREATE TABLE `application_panel` (
    `id` VARCHAR(16) NOT NULL,
    `channelId` VARCHAR(32) NOT NULL,
    `title` VARCHAR(256) NOT NULL,
    `body` TEXT NOT NULL,
    `buttonLabel` VARCHAR(80) NOT NULL,
    `revision` INTEGER NOT NULL DEFAULT 1,
    `handledRevision` INTEGER NOT NULL DEFAULT 0,
    `postedAt` DATETIME(3) NULL,
    `error` VARCHAR(500) NULL,
    `updatedByName` VARCHAR(64) NULL,
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- The bot says which channel it posted in, and which channels it can see.
ALTER TABLE `application_bot` ADD COLUMN `panelChannelId` VARCHAR(32) NULL,
    ADD COLUMN `channels` JSON NULL;
