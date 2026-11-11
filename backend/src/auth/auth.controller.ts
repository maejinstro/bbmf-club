import { Controller, Post, Body, HttpStatus, HttpCode, UseGuards, Get, Request, Res, UnauthorizedException, ForbiddenException, Param, ParseIntPipe } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import type { CookieOptions, Request as ExpressRequest, Response } from 'express';
import { ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { PasswordLinkDto, ResetPasswordDto } from './dto/reset-password.dto.js';
import { ChangeInitialPasswordDto } from './dto/change-initial-password.dto.js';
import { CreatePlayerInvitationDto } from './dto/create-player-invitation.dto.js';

@Controller('auth')
export class AuthController {
        constructor(private readonly authService: AuthService) { }

        @ApiBearerAuth('JWT-auth')
        @ApiOperation({ summary: 'Créer un compte joueur et envoyer son lien d’activation' })
        @UseGuards(JwtAuthGuard)
        @HttpCode(HttpStatus.CREATED)
        @Post('admin/invitations')
        async createPlayerInvitation(
                @Body() dto: CreatePlayerInvitationDto,
                @Request() req: ExpressRequest & { user: any },
        ) {
                if (req.user?.role !== 'admin') throw new ForbiddenException('Action réservée aux administrateurs.');
                return this.authService.createPlayerInvitation(dto);
        }

        private readonly refreshCookieName = 'club_refresh';

        private refreshCookieOptions(): CookieOptions {
                return {
                        httpOnly: true,
                        secure: process.env.NODE_ENV === 'production',
                        sameSite: 'lax',
                        path: process.env.SERVE_FRONTEND === 'true' ? '/api/v1/auth' : '/auth',
                        maxAge: 7 * 24 * 60 * 60 * 1000,
                };
        }

        private readRefreshCookie(req: ExpressRequest): string | undefined {
                const header = req.headers.cookie;
                if (!header) return undefined;
                const cookies = Array.isArray(header) ? header.join(';') : header;
                const cookie = cookies.split(';').map(part => part.trim())
                        .find(part => part.startsWith(`${this.refreshCookieName}=`));
                if (!cookie) return undefined;
                try {
                        return decodeURIComponent(cookie.slice(this.refreshCookieName.length + 1));
                } catch {
                        return undefined;
                }
        }

        private clearRefreshCookie(response: Response): void {
                const { maxAge: _maxAge, ...options } = this.refreshCookieOptions();
                response.clearCookie(this.refreshCookieName, options);
        }

        @ApiOperation({ summary: 'Connexion utilisateur et obtention du JWT' })
        @ApiResponse({ status: 200, description: 'Connexion réussie, retourne le token.' })
        @ApiResponse({ status: 401, description: 'Identifiants invalides.' })
        @HttpCode(HttpStatus.OK)
        @Post('login')
        async login(
                @Body() loginDto: LoginDto,
                @Res({ passthrough: true }) response: Response,
        ) {
                const session = await this.authService.login(loginDto);
                response.cookie(this.refreshCookieName, session.refreshToken, this.refreshCookieOptions());
                const { refreshToken: _refreshToken, ...publicSession } = session;
                return publicSession;
        }

        @ApiOperation({ summary: 'Renouveler la session avec le cookie sécurisé' })
        @HttpCode(HttpStatus.OK)
        @Post('refresh')
        async refresh(
                @Request() req: ExpressRequest,
                @Res({ passthrough: true }) response: Response,
        ) {
                try {
                        const session = await this.authService.refresh(this.readRefreshCookie(req));
                        response.cookie(this.refreshCookieName, session.refreshToken, this.refreshCookieOptions());
                        const { refreshToken: _refreshToken, ...publicSession } = session;
                        return publicSession;
                } catch (error) {
                        if (error instanceof UnauthorizedException) this.clearRefreshCookie(response);
                        throw error;
                }
        }

        @HttpCode(HttpStatus.OK)
        @Post('logout')
        async logout(
                @Request() req: ExpressRequest,
                @Res({ passthrough: true }) response: Response,
        ) {
                await this.authService.logout(this.readRefreshCookie(req));
                this.clearRefreshCookie(response);
                return { success: true };
        }

        @ApiBearerAuth('JWT-auth')
        @ApiOperation({ summary: 'Définir le mot de passe personnel après la première connexion' })
        @UseGuards(JwtAuthGuard)
        @HttpCode(HttpStatus.OK)
        @Post('change-initial-password')
        async changeInitialPassword(
                @Body() dto: ChangeInitialPasswordDto,
                @Request() req: ExpressRequest & { user: any },
                @Res({ passthrough: true }) response: Response,
        ) {
                const session = await this.authService.changeInitialPassword(req.user.idUser, dto);
                response.cookie(this.refreshCookieName, session.refreshToken, this.refreshCookieOptions());
                const { refreshToken: _refreshToken, ...publicSession } = session;
                return publicSession;
        }

        @ApiOperation({ summary: 'Créer une demande de réinitialisation sans révéler si le compte existe' })
        @HttpCode(HttpStatus.ACCEPTED)
        @Post('forgot-password')
        async forgotPassword(@Body() dto: ForgotPasswordDto) {
                await this.authService.requestPasswordReset(dto.email);
                return { message: 'Si le compte existe, la demande a été prise en charge. Si vous ne recevez pas de lien, contactez l’encadrement.' };
        }

        @ApiOperation({ summary: 'Réinitialiser un mot de passe avec un lien temporaire' })
        @HttpCode(HttpStatus.OK)
        @Post('password-link-status')
        async passwordLinkStatus(@Body() dto: PasswordLinkDto) {
                return { valid: await this.authService.isPasswordLinkValid(dto.token) };
        }

        @HttpCode(HttpStatus.OK)
        @Post('reset-password')
        async resetPassword(@Body() dto: ResetPasswordDto) {
                await this.authService.resetPassword(dto.token, dto.newPassword);
                return { success: true };
        }

        @ApiBearerAuth('JWT-auth')
        @UseGuards(JwtAuthGuard)
        @Get('reset-requests')
        async listPasswordResetRequests(@Request() req: ExpressRequest & { user: any }) {
                if (req.user?.role !== 'admin') throw new ForbiddenException('Action réservée aux administrateurs.');
                return this.authService.listPasswordResetRequests();
        }

        @ApiBearerAuth('JWT-auth')
        @UseGuards(JwtAuthGuard)
        @Post('reset-requests/:requestId/link')
        async generatePasswordResetLink(
                @Param('requestId', ParseIntPipe) requestId: number,
                @Request() req: ExpressRequest & { user: any },
        ) {
                if (req.user?.role !== 'admin') throw new ForbiddenException('Action réservée aux administrateurs.');
                return this.authService.generatePasswordResetLink(requestId, req.user.idUser);
        }

        @ApiBearerAuth('JWT-auth')
        @ApiOperation({ summary: 'Récupérer le profil de l’utilisateur connecté' })
        @ApiResponse({ status: 200, description: 'Profil récupéré avec succès.' })
        @ApiResponse({ status: 401, description: 'Token absent, invalide ou utilisateur supprimé.' })
        @UseGuards(JwtAuthGuard)
        @Get('me')
        async getProfile(@Request() req: ExpressRequest & { user: any }) {
                // Récupération de l'identifiant depuis le JWT (sub ou idUser)
                const userId = req.user.idUser || req.user.sub;

                // Appel au service pour interroger PostgreSQL en temps réel
                return this.authService.getProfile(userId);
        }
}
