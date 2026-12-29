-- AlterTable
ALTER TABLE `staff_users` ADD COLUMN `canEditQuestions` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `applications` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `discordId` VARCHAR(32) NOT NULL,
    `discordName` VARCHAR(64) NOT NULL,
    `accountCreatedAt` DATETIME(3) NOT NULL,
    `region` VARCHAR(32) NOT NULL,
    `platform` VARCHAR(8) NOT NULL,
    `answers` JSON NOT NULL,
    `status` VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    `submittedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `decidedById` VARCHAR(32) NULL,
    `decidedByName` VARCHAR(64) NULL,
    `decidedAt` DATETIME(3) NULL,
    `reason` VARCHAR(500) NULL,
    `revision` INTEGER NOT NULL DEFAULT 1,
    `handledRevision` INTEGER NOT NULL DEFAULT 0,
    `completedAt` DATETIME(3) NULL,
    `problem` VARCHAR(500) NULL,
    `alertedProblem` VARCHAR(500) NULL,
    `notifiedAt` DATETIME(3) NULL,
    `dmFailed` BOOLEAN NOT NULL DEFAULT false,
    `staffMessageIds` VARCHAR(500) NULL,
    `staffPostHash` VARCHAR(64) NULL,

    INDEX `applications_discordId_idx`(`discordId`),
    INDEX `applications_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_accounts` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `applicationId` BIGINT NOT NULL,
    `edition` VARCHAR(8) NOT NULL,
    `username` VARCHAR(32) NOT NULL,
    `uuid` CHAR(36) NULL,
    `appliedUuid` CHAR(36) NULL,
    `linkedUuid` CHAR(36) NULL,
    `linkedName` VARCHAR(32) NULL,
    `appliedLinkedUuid` CHAR(36) NULL,
    `requestedLinkedUuid` CHAR(36) NULL,
    `requestedLinkedName` VARCHAR(32) NULL,
    `confirmed` BOOLEAN NOT NULL DEFAULT false,
    `writtenAt` DATETIME(3) NULL,
    `requestedUsername` VARCHAR(32) NULL,
    `requestedUuid` CHAR(36) NULL,
    `refusedName` VARCHAR(32) NULL,
    `refusedAt` DATETIME(3) NULL,
    `refusedAlertedAt` DATETIME(3) NULL,

    INDEX `application_accounts_uuid_idx`(`uuid`),
    UNIQUE INDEX `application_accounts_applicationId_edition_key`(`applicationId`, `edition`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_questions` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `label` VARCHAR(45) NOT NULL,
    `description` VARCHAR(100) NULL,
    `type` VARCHAR(16) NOT NULL,
    `required` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_bot` (
    `id` VARCHAR(64) NOT NULL,
    `version` VARCHAR(32) NOT NULL,
    `lastSeenAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `installedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `problem` VARCHAR(1000) NULL,
    `panelMessageId` VARCHAR(32) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `application_accounts` ADD CONSTRAINT `application_accounts_applicationId_fkey` FOREIGN KEY (`applicationId`) REFERENCES `applications`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Starting questions; staff change them under Applications > Questions.
INSERT INTO `application_questions` (`label`, `description`, `type`, `required`, `sortOrder`) VALUES
    ('How old are you?', NULL, 'SHORT', true, 1),
    ('How did you find the server?', NULL, 'SHORT', true, 2),
    ('Why do you want to join?', NULL, 'PARAGRAPH', true, 3),
    ('Do you agree to the server rules?', 'Read them at voidsmp.com/rules', 'AGREE', true, 4);
