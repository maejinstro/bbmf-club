import { BadRequestException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { IsNull, Repository } from 'typeorm';
import { Users } from '../entities/Users.js';
import { AuthRefreshSession } from '../entities/AuthRefreshSession.js';
import { PasswordResetRequest } from '../entities/PasswordResetRequest.js';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { ChangeInitialPasswordDto } from './dto/change-initial-password.dto.js';
import { MailerService } from './mailer.service.js';
import { CreatePlayerInvitationDto } from './dto/create-player-invitation.dto.js';

@Injectable()
export class AuthService {

    constructor(
        private readonly usersService: UsersService,
        private readonly jwtService: JwtService,
        @InjectRepository(AuthRefreshSession)
        private readonly refreshSessionsRepository: Repository<AuthRefreshSession>,
        @InjectRepository(PasswordResetRequest)
        private readonly passwordResetRepository: Repository<PasswordResetRequest>,
        private readonly mailerService: MailerService,
    ) { }

    private readonly refreshLifetimeMs = 7 * 24 * 60 * 60 * 1000;
    private readonly resetLifetimeMs = 30 * 60 * 1000;

    private hashRefreshToken(token: string): string {
        return createHash('sha256').update(token).digest('hex');
    }

    async requestPasswordReset(email: string): Promise<void> {
        const user = await this.usersService.findByEmail(email.trim());
        if (!user) return;

        await this.issueOneTimePasswordLink(user.idUser, 'reset');
    }

    async createPlayerInvitation(dto: CreatePlayerInvitationDto) {
        const user = await this.usersService.createInvited(dto);
        await this.issueOneTimePasswordLink(user.idUser, 'activation');
        return { message: 'Compte créé. Un lien pour définir le mot de passe a été envoyé si le service de courriel est disponible.' };
    }

    private async issueOneTimePasswordLink(userId: number, purpose: 'reset' | 'activation'): Promise<void> {
        const now = new Date();
        const token = randomBytes(32).toString('base64url');
        const expiresAt = new Date(Date.now() + this.resetLifetimeMs);
        const request = await this.passwordResetRepository.manager.transaction(async manager => {
            const userRepository = manager.getRepository(Users);
            const lockedUser = await userRepository.findOne({
                where: { idUser: userId },
                lock: { mode: 'pessimistic_write' },
            });
            if (!lockedUser) return null;

            const resetRepository = manager.getRepository(PasswordResetRequest);
            await resetRepository.createQueryBuilder()
                .update()
                .set({ status: 'completed', tokenHash: null, expiresAt: null, processedByUserId: null, updatedAt: now })
                .where('user_id = :userId', { userId: lockedUser.idUser })
                .andWhere('status IN (:...statuses)', { statuses: ['pending', 'link_generated'] })
                .execute();

            const passwordReset = await resetRepository.save(resetRepository.create({
                userId: lockedUser.idUser,
                status: 'link_generated',
                tokenHash: this.hashRefreshToken(token),
                expiresAt,
                processedByUserId: null,
            }));
            return { passwordReset, email: lockedUser.email };
        });
        if (!request) return;

        const sendEmail = purpose === 'activation'
            ? this.mailerService.sendAccountActivation.bind(this.mailerService)
            : this.mailerService.sendPasswordReset.bind(this.mailerService);
        const sent = await sendEmail(request.email, this.mailerService.createPasswordResetUrl(token, purpose), expiresAt);
        if (!sent) {
            request.passwordReset.status = 'pending';
            request.passwordReset.tokenHash = null;
            request.passwordReset.expiresAt = null;
            request.passwordReset.updatedAt = new Date();
            await this.passwordResetRepository.save(request.passwordReset);
        }
    }

    async listPasswordResetRequests() {
        const requests = await this.passwordResetRepository.find({
            where: { status: 'pending' },
            relations: { user: true },
            order: { createdAt: 'ASC' },
        });
        return requests.map(({ idRequest, userId, status, createdAt, expiresAt, user }) => ({
            idRequest, userId, username: user.username, email: user.email, status, createdAt, expiresAt,
        }));
    }

    async generatePasswordResetLink(requestId: number, adminId: number): Promise<{ resetUrl: string; expiresAt: Date }> {
        const request = await this.passwordResetRepository.findOne({ where: { idRequest: requestId, status: 'pending' } });
        if (!request) throw new UnauthorizedException('Demande introuvable ou déjà traitée.');

        const token = randomBytes(32).toString('base64url');
        const expiresAt = new Date(Date.now() + this.resetLifetimeMs);
        request.status = 'link_generated';
        request.tokenHash = this.hashRefreshToken(token);
        request.expiresAt = expiresAt;
        request.processedByUserId = adminId;
        request.updatedAt = new Date();
        await this.passwordResetRepository.save(request);

        const user = await this.usersService.findById(request.userId);
        return { resetUrl: this.mailerService.createPasswordResetUrl(token, user?.mustChangePassword ? 'activation' : 'reset'), expiresAt };
    }

    async isPasswordLinkValid(token: string): Promise<boolean> {
        const request = await this.passwordResetRepository.findOne({ where: { tokenHash: this.hashRefreshToken(token), status: 'link_generated' } });
        return !!request?.expiresAt && request.expiresAt.getTime() > Date.now();
    }

    async resetPassword(token: string, newPassword: string): Promise<void> {
        if(newPassword.length<12||Buffer.byteLength(newPassword,'utf8')>72)throw new BadRequestException('Le mot de passe doit faire au moins 12 caractères et au plus 72 octets.');
        const tokenHash = this.hashRefreshToken(token);
        await this.passwordResetRepository.manager.transaction(async manager => {
            const resetRepository = manager.getRepository(PasswordResetRequest);
            const request = await resetRepository.findOne({
                where: { tokenHash, status: 'link_generated' },
                lock: { mode: 'pessimistic_write' },
            });
            if (!request || !request.expiresAt || request.expiresAt.getTime() <= Date.now()) {
                throw new UnauthorizedException('Lien de réinitialisation invalide ou expiré.');
            }

            const userRepository = manager.getRepository(Users);
            const user = await userRepository.findOne({ where: { idUser: request.userId }, lock: { mode: 'pessimistic_write' } });
            if (!user) throw new UnauthorizedException('Lien de réinitialisation invalide ou expiré.');

            user.passwordHash = await bcrypt.hash(newPassword, 12);
            user.mustChangePassword = false;
            user.passwordChangedAt = new Date();
            await userRepository.save(user);
            await manager.update(AuthRefreshSession, { userId: user.idUser, revokedAt: IsNull() }, { revokedAt: new Date() });
            await resetRepository.createQueryBuilder()
                .update()
                .set({ status: 'completed', tokenHash: null, expiresAt: null, updatedAt: new Date() })
                .where('user_id = :userId', { userId: user.idUser })
                .andWhere('status IN (:...statuses)', { statuses: ['pending', 'link_generated'] })
                .execute();
        });
    }

    private async createRefreshSession(user: Users) {
        const refreshToken = randomBytes(32).toString('base64url');
        const session = await this.refreshSessionsRepository.save(this.refreshSessionsRepository.create({
            userId: user.idUser,
            tokenHash: this.hashRefreshToken(refreshToken),
            expiresAt: new Date(Date.now() + this.refreshLifetimeMs),
            revokedAt: null,
        }));
        return { refreshToken, sessionId: session.idSession };
    }

    private async createSessionResponse(user: Users) {
        const {refreshToken,sessionId} = await this.createRefreshSession(user);
        const accessToken = await this.generateToken(user, sessionId);
        return {
            user: { idUser: user.idUser, username: user.username, role: user.role, mustChangePassword: user.mustChangePassword },
            accessToken,
            refreshToken,
        };
    }

    private async generateToken(user: Users, sessionId: number) {

        const payload = {
            sub: user.idUser,
            idUser: user.idUser,
            email: user.email,
            username: user.username,
            role: user.role,
            pwdv: user.passwordChangedAt?.getTime() ?? 0,
            sid: sessionId,
        };

        return this.jwtService.signAsync(payload);
    }

    async register(RegisterDto: RegisterDto) {

        const user = await this.usersService.create({
            email: RegisterDto.email,
            username: RegisterDto.username,
            password: RegisterDto.password,
        });

        return this.createSessionResponse(user);
    }

    async login(LoginDto: LoginDto) {

        const user = await this.usersService.findByUsername(LoginDto.username);
        if (!user || !(await bcrypt.compare(LoginDto.password, user.passwordHash))) {
            throw new UnauthorizedException('Identifiants invalides.');
        }

        return this.createSessionResponse(user);
    }

    async refresh(refreshToken?: string) {
        if (!refreshToken) throw new UnauthorizedException('Session de renouvellement absente.');

        return this.refreshSessionsRepository.manager.transaction(async (manager) => {
            const session = await manager.findOne(AuthRefreshSession, {
                where: { tokenHash: this.hashRefreshToken(refreshToken) },
                lock: { mode: 'pessimistic_write' },
            });

            if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
                throw new UnauthorizedException('Session expirée ou révoquée.');
            }

            const user = await this.usersService.findById(session.userId);
            if (!user) {
                session.revokedAt = new Date();
                await manager.save(session);
                throw new UnauthorizedException('Utilisateur introuvable ou supprimé.');
            }

            const nextRefreshToken = randomBytes(32).toString('base64url');
            session.tokenHash = this.hashRefreshToken(nextRefreshToken);
            session.expiresAt = new Date(Date.now() + this.refreshLifetimeMs);
            await manager.save(session);

            return {
                user: { idUser: user.idUser, username: user.username, role: user.role, mustChangePassword: user.mustChangePassword },
                accessToken: await this.generateToken(user, session.idSession),
                refreshToken: nextRefreshToken,
            };
        });
    }

    async logout(refreshToken?: string): Promise<void> {
        if (!refreshToken) return;
        const session = await this.refreshSessionsRepository.findOne({
            where: { tokenHash: this.hashRefreshToken(refreshToken), revokedAt: IsNull() },
        });
        if (session) {
            session.revokedAt = new Date();
            await this.refreshSessionsRepository.save(session);
        }
    }

    async changeInitialPassword(userId: number, dto: ChangeInitialPasswordDto) {
        if (dto.newPassword !== dto.confirmation) {
            throw new BadRequestException('Les deux mots de passe ne correspondent pas.');
        }
        if (Buffer.byteLength(dto.newPassword, 'utf8') > 72) {
            throw new BadRequestException('Le nouveau mot de passe ne peut pas dépasser 72 octets.');
        }

        return this.refreshSessionsRepository.manager.transaction(async manager => {
            const userRepository = manager.getRepository(Users);
            const user = await userRepository.findOne({ where: { idUser: userId }, lock: { mode: 'pessimistic_write' } });
            if (!user) throw new UnauthorizedException('Utilisateur introuvable ou supprimé.');
            if (!user.mustChangePassword) {
                throw new ForbiddenException('Le changement du mot de passe initial n’est pas requis pour ce compte.');
            }
            if (await bcrypt.compare(dto.newPassword, user.passwordHash)) {
                throw new BadRequestException('Le nouveau mot de passe doit être différent du mot de passe provisoire.');
            }

            user.passwordHash = await bcrypt.hash(dto.newPassword, 12);
            user.mustChangePassword = false;
            user.passwordChangedAt = new Date();
            await userRepository.save(user);

            await manager.update(AuthRefreshSession, { userId: user.idUser, revokedAt: IsNull() }, { revokedAt: new Date() });
            const refreshToken = randomBytes(32).toString('base64url');
            const newSession = await manager.save(AuthRefreshSession, manager.create(AuthRefreshSession, {
                userId: user.idUser,
                tokenHash: this.hashRefreshToken(refreshToken),
                expiresAt: new Date(Date.now() + this.refreshLifetimeMs),
                revokedAt: null,
            }));

            return {
                user: { idUser: user.idUser, username: user.username, role: user.role, mustChangePassword: false },
                accessToken: await this.generateToken(user, newSession.idSession),
                refreshToken,
            };
        });
    }

    async getProfile(userId: number) {
        const user = await this.usersService.findById(userId);
        
        if (!user) {
            throw new UnauthorizedException('Utilisateur introuvable ou supprimé.');
        }

        return {
            idUser: user.idUser,
            username: user.username,
            role: user.role,
            mustChangePassword: user.mustChangePassword,
        };
    }
}
