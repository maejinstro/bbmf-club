import {
  CanActivate,           // Contrat d'un Guard NestJS
  ExecutionContext,      // Accès au contexte de la requête
  ForbiddenException,
  Injectable,            // Autorise l'injection de dépendances
  NotFoundException,     // Erreur 404 produite par UsersService
  UnauthorizedException, // Erreur HTTP 401
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { UsersService } from '../users/users.service.js';
import './types.js';

@Injectable()

export class JwtAuthGuard implements CanActivate {

  constructor(
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>(); // Récupérer la requête HTTP
    const token = this.extractTokenFromHeader(request); // Extraire le JWT de l'en-tête Authorization

    if (!token) {throw new UnauthorizedException('Token manquant');} // Refuser toute requête sans token

    let payload: unknown // Le contenu JWT n'est pas encore considéré fiable

    // Vérifier la signature et l'expiration du JWT
    try { payload = await this.jwtService.verifyAsync(token); } 
    catch { throw new UnauthorizedException('Token invalide ou expiré'); }

    // Vérifier la structure et le type de sub
    if (typeof payload !== 'object' || payload === null || !('sub' in payload) || typeof payload.sub !== 'number' || !Number.isSafeInteger(payload.sub) || payload.sub <= 0)
      { throw new UnauthorizedException( 'Identifiant utilisateur invalide dans le token' );}

    let user // Préparer le résultat de la recherche

    // Rechercher le compte actuel dans PostgreSQL
    try {user = await this.usersService.findOne(payload.sub);} 
    catch (error)

    // Utilisateur inexistant : convertir 404 en 401
    {
      if (error instanceof NotFoundException) 
        { throw new UnauthorizedException('Utilisateur non trouvé ou compte inexistant'); }
      throw error; // Ne pas masquer les autres erreurs
    }

    // A password change invalidates previously issued access tokens as well as refresh tokens.
    const passwordVersion = user.passwordChangedAt?.getTime() ?? 0;
    const tokenPasswordVersion = 'pwdv' in payload ? payload.pwdv : 0;
    if (tokenPasswordVersion !== passwordVersion) {
      throw new UnauthorizedException('Session invalidée après changement du mot de passe.');
    }
    if(!('sid' in payload)||typeof payload.sid!=='number'||!Number.isSafeInteger(payload.sid)||payload.sid<1||!(await this.usersService.isSessionActive(user.idUser,payload.sid))) {
      throw new UnauthorizedException('Session expirée ou révoquée.');
    }

    // Reconstituer l'identité depuis PostgreSQL
    request.user = {
      idUser: user.idUser,
      sessionId: payload.sid,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
    };

    if (user.mustChangePassword && !(request.method === 'POST' && request.path.endsWith('/auth/change-initial-password'))) {
      throw new ForbiddenException({
        code: 'PASSWORD_CHANGE_REQUIRED',
        message: 'Vous devez choisir votre mot de passe personnel avant de continuer.',
      });
    }

    // Autoriser NestJS à poursuivre la requête
    return true;
  }

  private extractTokenFromHeader(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined; // Accepter uniquement le schéma Bearer
  }
}

