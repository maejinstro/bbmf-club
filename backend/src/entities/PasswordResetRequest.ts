import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { Users } from './Users.js';

export type PasswordResetStatus = 'pending' | 'link_generated' | 'completed';

@Entity('password_reset_requests', { schema: 'public' })
@Index('uq_password_reset_requests_token_hash', ['tokenHash'], { unique: true })
@Index('ix_password_reset_requests_status_created', ['status', 'createdAt'])
export class PasswordResetRequest {
  @PrimaryGeneratedColumn({ type: 'integer', name: 'id_request' })
  idRequest: number;

  @Column('integer', { name: 'user_id' })
  userId: number;

  @Column('character varying', { name: 'status', length: 20, default: 'pending' })
  status: PasswordResetStatus;

  @Column('character varying', { name: 'token_hash', length: 64, nullable: true })
  tokenHash: string | null;

  @Column('timestamp with time zone', { name: 'expires_at', nullable: true })
  expiresAt: Date | null;

  @Column('integer', { name: 'processed_by_user_id', nullable: true })
  processedByUserId: number | null;

  @Column('timestamp with time zone', { name: 'created_at', default: () => 'now()' })
  createdAt: Date;

  @Column('timestamp with time zone', { name: 'updated_at', default: () => 'now()' })
  updatedAt: Date;

  @ManyToOne(() => Users, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn([{ name: 'user_id', referencedColumnName: 'idUser' }])
  user: Relation<Users>;

  @ManyToOne(() => Users, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn([{ name: 'processed_by_user_id', referencedColumnName: 'idUser' }])
  processedBy: Relation<Users> | null;
}
