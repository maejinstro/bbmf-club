import type { MigrationInterface, QueryRunner } from 'typeorm';
import { restrictHistoryForeignKeys, restoreHistoryForeignKeys } from '../../database/history-foreign-keys.js';

// Identité conservée pour les bases où cette migration est déjà enregistrée.
export class UpdateForeignKeyConstraintsRestrict1711000000000 implements MigrationInterface {
  name = 'UpdateForeignKeyConstraintsRestrict1711000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await restrictHistoryForeignKeys(queryRunner, this.name);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await restoreHistoryForeignKeys(queryRunner, this.name);
  }
}
