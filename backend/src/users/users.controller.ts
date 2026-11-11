import { Controller, Get, Body, Patch, Param, UseGuards, ParseIntPipe, Req, ForbiddenException, BadRequestException } from '@nestjs/common';
import type { Request } from 'express';
import { UsersService } from './users.service.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { UpdateRoleDto } from './dto/update-role.dto.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) { }

  @Get()
  @UseGuards(JwtAuthGuard)
  async findAll(@Req() request: Request) {
    const role = request.user?.role;
    const allowedRoles = ['admin', 'staff', 'coach', 'coach_player'];

    if (!role || !allowedRoles.includes(role)) {
      throw new ForbiddenException("non autorisé");
    }

    if (role === 'admin') {
      const users = await this.usersService.findAll();
      return (users as any[]).map((user) => {
        const { password: _password, passwordHash: _passwordHash, ...safeUser } = user;
        return safeUser;
      });
    }

    const players = await this.usersService.findPlayersOnly();
    return (players as any[]).map((user) => {
      const { password: _password, passwordHash: _passwordHash, ...safeUser } = user;
      return safeUser;
    });
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: Request) {
    const role = request.user?.role;
    const userId = request.user?.idUser;
    const allowedRoles = ['admin', 'staff', 'coach', 'coach_player'];

    const targetUser = await this.usersService.findOne(id);

    const isAdmin = role === 'admin';
    const isSelf = userId === id;
    const isEncadrement = role && allowedRoles.includes(role) && role !== 'admin';
    const isTargetPlayer = ['player','coach_player'].includes(targetUser.role);

    if (!isAdmin && !isSelf && !(isEncadrement && isTargetPlayer)) {
      throw new ForbiddenException("non autorisé");
    }

    const { password: _password, passwordHash: _passwordHash, ...safeUser } = targetUser as any;
    return safeUser;
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
    @Req() request: Request) {
    const role = request.user?.role;
    const userId = request.user?.idUser;
    const allowedRoles = ['admin', 'staff', 'coach', 'coach_player'];
    const targetUser = await this.usersService.findOne(id);
    if (role !== 'admin') {
      const mayEditPlayer = userId === id || (['player','coach_player'].includes(targetUser.role)
        && !!role && allowedRoles.includes(role));
      if (!mayEditPlayer) throw new ForbiddenException("non autorisé");

      const allowedFields = ['firstName', 'lastName', 'birthdate', 'position', 'phone'];
      const providedKeys = Object.entries(updateUserDto).filter(([, value]) => value !== undefined).map(([key]) => key);

      for (const key of providedKeys) {
        if (!allowedFields.includes(key)) {
          throw new ForbiddenException("non autorisé");
        }
      }

    }

    if (!Object.values(updateUserDto).some(value => value !== undefined)) {
      throw new BadRequestException('Requête PATCH vide non autorisée.');
    }
    return this.usersService.update(id, updateUserDto);
  }

  @Patch(':id/role')
  @UseGuards(JwtAuthGuard)
  updateRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRoleDto,
    @Req() request: Request) {
    if (request.user?.role !== 'admin')
      throw new ForbiddenException('Action réservée aux administrateurs.');

    return this.usersService.updateRole(id, dto.role, request.user.idUser);
  }
}
