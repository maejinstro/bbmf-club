import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { Users } from './Users.js';

@Entity('auth_refresh_sessions', { schema: 'public' })
@Index('uq_auth_refresh_sessions_token_hash', ['tokenHash'], { unique: true })
@Index('ix_auth_refresh_sessions_user_id', ['userId'])
export class AuthRefreshSession {
  @PrimaryGeneratedColumn({ type: 'integer', name: 'id_session' })
  idSession: number;

  @Column('integer', { name: 'user_id' })
  userId: number;

  @Column('character varying', { name: 'token_hash', length: 64 })
  tokenHash: string;

  @Column('timestamp with time zone', { name: 'expires_at' })
  expiresAt: Date;

  @Column('timestamp with time zone', { name: 'revoked_at', nullable: true })
  revokedAt: Date | null;

  @Column('timestamp with time zone', { name: 'created_at', default: () => 'now()' })
  createdAt: Date;

  @ManyToOne(() => Users, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn([{ name: 'user_id', referencedColumnName: 'idUser' }])
  user: Relation<Users>;
}
