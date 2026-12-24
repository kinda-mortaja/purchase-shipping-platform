import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1797862028860 implements MigrationInterface {
    name = 'InitialSchema1797862028860'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`users\` (\`id\` int NOT NULL AUTO_INCREMENT, \`fullName\` varchar(100) NOT NULL, \`email\` varchar(150) NOT NULL, \`passwordHash\` varchar(255) NOT NULL, \`phone\` varchar(20) NULL, \`role\` enum ('admin', 'agent', 'customer') NOT NULL DEFAULT 'customer', \`isActive\` tinyint NOT NULL DEFAULT 1, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), UNIQUE INDEX \`IDX_97672ac88f789774dd47f7c8be\` (\`email\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`order_items\` (\`id\` int NOT NULL AUTO_INCREMENT, \`productName\` varchar(200) NOT NULL, \`productUrl\` text NULL, \`quantity\` int UNSIGNED NOT NULL DEFAULT '1', \`unitPrice\` decimal(12,2) NULL, \`currency\` varchar(10) NOT NULL DEFAULT 'USD', \`notes\` text NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`orderId\` int NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`orders\` (\`id\` int NOT NULL AUTO_INCREMENT, \`orderNumber\` varchar(30) NOT NULL, \`status\` enum ('pending', 'under_review', 'approved', 'purchasing', 'purchased', 'cancelled') NOT NULL DEFAULT 'pending', \`notes\` text NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`customerId\` int NOT NULL, \`agentId\` int NULL, UNIQUE INDEX \`IDX_59b0c3b34ea0fa5562342f2414\` (\`orderNumber\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`shipments\` (\`id\` int NOT NULL AUTO_INCREMENT, \`shipmentNumber\` varchar(30) NOT NULL, \`trackingNumber\` varchar(100) NULL, \`carrier\` varchar(100) NULL, \`status\` enum ('preparing', 'shipped', 'in_transit', 'customs', 'delivered', 'delayed', 'cancelled') NOT NULL DEFAULT 'preparing', \`shippingCost\` decimal(12,2) NOT NULL DEFAULT '0.00', \`currency\` varchar(10) NOT NULL DEFAULT 'USD', \`shippedAt\` date NULL, \`estimatedArrival\` date NULL, \`deliveredAt\` date NULL, \`notes\` text NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), UNIQUE INDEX \`IDX_31113d5a7672c472cf23d27648\` (\`shipmentNumber\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`shipment_items\` (\`id\` int NOT NULL AUTO_INCREMENT, \`quantity\` int UNSIGNED NOT NULL DEFAULT '1', \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`shipmentId\` int NOT NULL, \`orderItemId\` int NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`invoices\` (\`id\` int NOT NULL AUTO_INCREMENT, \`invoiceNumber\` varchar(30) NOT NULL, \`subtotal\` decimal(12,2) NOT NULL DEFAULT '0.00', \`commissionAmount\` decimal(12,2) NOT NULL DEFAULT '0.00', \`shippingAmount\` decimal(12,2) NOT NULL DEFAULT '0.00', \`otherFees\` decimal(12,2) NOT NULL DEFAULT '0.00', \`totalAmount\` decimal(12,2) NOT NULL DEFAULT '0.00', \`currency\` varchar(10) NOT NULL DEFAULT 'USD', \`paymentStatus\` enum ('unpaid', 'paid', 'partially_paid') NOT NULL DEFAULT 'unpaid', \`issuedAt\` date NULL, \`notes\` text NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`orderId\` int NOT NULL, UNIQUE INDEX \`IDX_bf8e0f9dd4558ef209ec111782\` (\`invoiceNumber\`), UNIQUE INDEX \`REL_a58a78a0e0031dd93a2f56f1e8\` (\`orderId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`order_items\` ADD CONSTRAINT \`FK_f1d359a55923bb45b057fbdab0d\` FOREIGN KEY (\`orderId\`) REFERENCES \`orders\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`orders\` ADD CONSTRAINT \`FK_e5de51ca888d8b1f5ac25799dd1\` FOREIGN KEY (\`customerId\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`orders\` ADD CONSTRAINT \`FK_98f71dbb92cea9a36e3a196f7b9\` FOREIGN KEY (\`agentId\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`shipment_items\` ADD CONSTRAINT \`FK_eeef177e88218449410bbb3af44\` FOREIGN KEY (\`shipmentId\`) REFERENCES \`shipments\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`shipment_items\` ADD CONSTRAINT \`FK_2590a15118d9fef2d0f7793a8b2\` FOREIGN KEY (\`orderItemId\`) REFERENCES \`order_items\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`invoices\` ADD CONSTRAINT \`FK_a58a78a0e0031dd93a2f56f1e8e\` FOREIGN KEY (\`orderId\`) REFERENCES \`orders\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`invoices\` DROP FOREIGN KEY \`FK_a58a78a0e0031dd93a2f56f1e8e\``);
        await queryRunner.query(`ALTER TABLE \`shipment_items\` DROP FOREIGN KEY \`FK_2590a15118d9fef2d0f7793a8b2\``);
        await queryRunner.query(`ALTER TABLE \`shipment_items\` DROP FOREIGN KEY \`FK_eeef177e88218449410bbb3af44\``);
        await queryRunner.query(`ALTER TABLE \`orders\` DROP FOREIGN KEY \`FK_98f71dbb92cea9a36e3a196f7b9\``);
        await queryRunner.query(`ALTER TABLE \`orders\` DROP FOREIGN KEY \`FK_e5de51ca888d8b1f5ac25799dd1\``);
        await queryRunner.query(`ALTER TABLE \`order_items\` DROP FOREIGN KEY \`FK_f1d359a55923bb45b057fbdab0d\``);
        await queryRunner.query(`DROP INDEX \`REL_a58a78a0e0031dd93a2f56f1e8\` ON \`invoices\``);
        await queryRunner.query(`DROP INDEX \`IDX_bf8e0f9dd4558ef209ec111782\` ON \`invoices\``);
        await queryRunner.query(`DROP TABLE \`invoices\``);
        await queryRunner.query(`DROP TABLE \`shipment_items\``);
        await queryRunner.query(`DROP INDEX \`IDX_31113d5a7672c472cf23d27648\` ON \`shipments\``);
        await queryRunner.query(`DROP TABLE \`shipments\``);
        await queryRunner.query(`DROP INDEX \`IDX_59b0c3b34ea0fa5562342f2414\` ON \`orders\``);
        await queryRunner.query(`DROP TABLE \`orders\``);
        await queryRunner.query(`DROP TABLE \`order_items\``);
        await queryRunner.query(`DROP INDEX \`IDX_97672ac88f789774dd47f7c8be\` ON \`users\``);
        await queryRunner.query(`DROP TABLE \`users\``);
    }

}
