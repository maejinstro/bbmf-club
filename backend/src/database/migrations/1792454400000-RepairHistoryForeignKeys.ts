import type { MigrationInterface, QueryRunner } from 'typeorm';
import { restrictHistoryForeignKeys, restoreHistoryForeignKeys } from '../../database/history-foreign-keys.js';

// Corrige aussi une base ayant déjà exécuté l'ancienne migration.
export class RepairHistoryForeignKeys1792454400000 implements MigrationInterface {
  name = 'RepairHistoryForeignKeys1792454400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await restrictHistoryForeignKeys(queryRunner, this.name);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await restoreHistoryForeignKeys(queryRunner, this.name);
  }
}
