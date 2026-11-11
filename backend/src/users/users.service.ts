import { Injectable, ConflictException, NotFoundException, ForbiddenException, InternalServerErrorException } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { Users } from '../entities/Users.js';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, MoreThan, Repository } from 'typeorm';
import { AuthRefreshSession } from '../entities/AuthRefreshSession.js';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { USER_ROLES, type UserRole } from './dto/update-role.dto.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(Users)
    private readonly usersRepository: Repository<Users>) { }

  async findAll() {
    return (await this.usersRepository.find()).map(user=>this.normalizeProfile(user));
  }

  async findPlayersOnly() {
    return (await this.usersRepository.find({ where: { role: In(['player','coach_player']) } })).map(user=>this.normalizeProfile(user));
  }

  private normalizeProfile(user:Users):Users {
    const legacy:Record<string,string>={'Gardien':'goalkeeper','Défenseur':'defender','Milieu':'winger','Attaquant':'pivot'};
    if(user.position)user.position=legacy[user.position]??user.position;
    return user;
  }

  async findOne(id: number) {
    if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {

      throw new NotFoundException(`Utilisateur ${id} introuvable`);
    }
    const user = await this.usersRepository.findOne({ where: { idUser: id } });

    if (!user) {
      throw new NotFoundException(`Utilisateur ${id} introuvable`);
    }
    return this.normalizeProfile(user);
  }

  async create(createUserDto: CreateUserDto) {
    const existingEmail = await this.usersRepository.findOne({ where: { email: createUserDto.email } });

    if (existingEmail) throw new ConflictException('Email déjà utilisé');

    const existingUsername = await this.usersRepository.findOne({ where: { username: createUserDto.username } });

    if (existingUsername) throw new ConflictException('Username déjà utilisé');

    const passwordHash = await bcrypt.hash(createUserDto.password, 12);

    const user = this.usersRepository.create({
      email: createUserDto.email,
      passwordHash,
      username: createUserDto.username,
      firstName: createUserDto.firstName ?? null,
      lastName: createUserDto.lastName ?? null,
      position: createUserDto.position ?? null,
      role: 'player',
      mustChangePassword: true,
      passwordChangedAt: null,
    });

    try {
      return await this.usersRepository.save(user);
    }

    catch (error: any) {
      if (error?.code === '23505') {
        throw new ConflictException('Un utilisateur avec cet email ou ce nom d\'utilisateur existe déjà.');
      }
      throw new InternalServerErrorException('Erreur lors de la création de l\'utilisateur.');
    }
  }

  async createInvited(input: { email: string; username: string; firstName?: string; lastName?: string; position?: string }) {
    const inaccessiblePassword = randomBytes(32).toString('base64url');
    return this.create({ ...input, password: inaccessiblePassword });
  }

  async findByEmail(email: string) {
    return this.usersRepository.findOne({ where: { email } });
  }

  async findById(idUser: number) {
    if (!Number.isSafeInteger(idUser) || idUser <= 0 || idUser > 2147483647) return null;

    return this.usersRepository.findOne({ where: { idUser } });
  }

  async isSessionActive(userId:number,sessionId:number):Promise<boolean> {
    const session=await this.usersRepository.manager.getRepository(AuthRefreshSession).findOne({
      where:{userId,idSession:sessionId,revokedAt:IsNull(),expiresAt:MoreThan(new Date())},
    });
    return Boolean(session);
  }

  async findByUsername(username: string) {
    return this.usersRepository.findOne({ where: { username } });
  }

  async update(id: number, updateUserDto: UpdateUserDto) {
    const user = await this.findOne(id);

    if (updateUserDto.email) {
      const existingEmail = await this.usersRepository.findOne({ where: { email: updateUserDto.email } });

      if (existingEmail && existingEmail.idUser !== id) {
        throw new ConflictException('Email déjà utilisé');
      }
      user.email = updateUserDto.email;
    }

    if (updateUserDto.username) {
      const existingUsername = await this.usersRepository.findOne({ where: { username: updateUserDto.username } });

      if (existingUsername && existingUsername.idUser !== id) {
        throw new ConflictException('Username déjà utilisé');
      }
      user.username = updateUserDto.username;
    }

    if (updateUserDto.password) {
      user.passwordHash = await bcrypt.hash(updateUserDto.password, 12);
      user.mustChangePassword = true;
      user.passwordChangedAt = new Date();
    }
    if (updateUserDto.firstName !== undefined)
      user.firstName = updateUserDto.firstName ?? null;

    if (updateUserDto.lastName !== undefined)
      user.lastName = updateUserDto.lastName ?? null;

    if (updateUserDto.birthdate !== undefined)
      user.birthdate = updateUserDto.birthdate ?? null;

    if (updateUserDto.phone !== undefined)
      user.phone = updateUserDto.phone ?? null;

    if (updateUserDto.position !== undefined)
      user.position = updateUserDto.position ?? null;

    try {
      // Protection contre l'écrasement concurrent des rôles.
      const fields: Partial<Users> = {};

      for (const key of [
        'email',
        'username',
        'firstName',
        'lastName',
        'birthdate',
        'phone',
        'position'
      ] as const) {

        if (updateUserDto[key] !== undefined) (
          fields as Record<string, unknown>
        )
        [key] = user[key];
      }

      if (updateUserDto.password) {
        fields.passwordHash = user.passwordHash;
        fields.mustChangePassword = true;
        fields.passwordChangedAt = user.passwordChangedAt;
      }

      await this.usersRepository.manager.transaction(async manager=>{
        await manager.update(Users,{ idUser: id },fields);
        if(updateUserDto.password)await manager.update(AuthRefreshSession,{userId:id,revokedAt:IsNull()},{revokedAt:new Date()});
      });

      return await this.findOne(id);
    }

    catch (error: any) {
      if (error?.code === '23505') {
        throw new ConflictException('Un utilisateur avec cet email ou ce nom d\'utilisateur existe déjà.');
      }
      throw new InternalServerErrorException('Erreur lors de la mise à jour de l\'utilisateur.');
    }
  }

  async updateRole(id: number, role: UserRole, actorId: number) {
    if (!USER_ROLES.includes(role))
      throw new ForbiddenException('Rôle non autorisé.');

    await this.findOne(id);

    return this.usersRepository.manager.transaction(async manager => {

      // Sérialise les promotions et rétrogradations afin que des requêtes concurrentes ne puissent pas supprimer le dernier administrateur.
      await manager.query('SELECT pg_advisory_xact_lock(716204, 1)');

      const repository = manager.getRepository(Users);

      const actor = await repository.findOne({ where: { idUser: actorId } });

      if (actor?.role !== 'admin')
        throw new ForbiddenException('Action réservée aux administrateurs.');

      const user = await repository.findOne({
        where: { idUser: id }
      });

      if (!user)
        throw new NotFoundException('Utilisateur introuvable.');

      if (user.role === 'admin' && role !== 'admin' && await repository.count({
        where: { role: 'admin' }
      }) <= 1) {
        throw new ConflictException('Le dernier administrateur doit conserver son rôle.');
      }

      await repository.update({ idUser: id }, { role });

      user.role = role;
      // Mise à jour et suppression du hash dans la réponse
      const { passwordHash: _passwordHash, ...safeUser } = user;

      return safeUser;
    });
  }

  remove(_id: number) {
    throw new ForbiddenException('La suppression des utilisateurs est désactivée.');
  }
}
