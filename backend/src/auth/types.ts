export interface JwtPayload {
  sub: number;
  role: string;
}

declare module 'express' {
  interface Request {
    user?: AuthenticatedUser;
  }
}

export interface AuthenticatedUser{
  idUser: number;
  sessionId?: number;
  role: string;
  mustChangePassword: boolean;
}
