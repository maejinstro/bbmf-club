import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Stadium } from '../entities/Stadium.js';

@Injectable()
export class StadiumService {
  constructor(
    @InjectRepository(Stadium)
    private readonly stadiumRepository: Repository<Stadium>,
  ) {}

  async findAll(): Promise<Stadium[]> {
    return await this.stadiumRepository.find({ order: { name: 'ASC' } });
  }
}