import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Opponents } from '../entities/Opponents.js';

@Injectable()
export class OpponentsService {
  constructor(
    @InjectRepository(Opponents)
    private readonly opponentsRepository: Repository<Opponents>,
  ) {}

  async findAll(): Promise<Opponents[]> {
    return await this.opponentsRepository.find({ order: { name: 'ASC' } });
  }
}