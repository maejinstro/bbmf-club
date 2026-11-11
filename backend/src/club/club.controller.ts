import { BadRequestException, Body, Controller, ForbiddenException, Get, NotFoundException, Param, ParseIntPipe, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { IsBoolean, IsEmail, IsIn, IsInt, IsNumber, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { SaisonsService } from '../saisons/saisons.service.js';

class TrainingDto {
  @IsString() @Length(1, 100) name!: string;
  @IsString() @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/) date!: string;
  @IsInt() @Min(1) @Max(2147483647) seasonId!: number;
  @IsIn(['scheduled', 'completed', 'cancelled']) status!: string;
}
class AttendanceDto { @IsIn(['available', 'absent', 'present']) status!: string; }
class MembershipDto {
  @IsInt() @Min(1) @Max(2147483647) userId!: number;
  @IsInt() @Min(1) @Max(2147483647) seasonId!: number;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(99999999) amount!: number;
  @IsIn(['paid', 'unpaid']) status!: string;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) paymentDate?: string;
}
class AffiliationDto {
  @IsInt() @Min(1) @Max(2147483647) userId!: number;
  @IsInt() @Min(1) @Max(2147483647) seasonId!: number;
  @IsString() @Length(1, 50) number!: string;
  @IsIn(['active', 'inactive']) status!: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) date!: string;
}
class ClubDto {
  @IsString() @Length(1, 100) name!: string;
  @IsString() @Length(0, 50) registrationNumber!: string;
  @IsEmail() email!: string;
  @IsString() @Length(0, 255) headOffice!: string;
  @IsString() @Length(0, 100) president!: string;
  @IsString() @Length(0, 100) vicePresident!: string;
  @Matches(/^#[0-9a-fA-F]{6}$/) mainColor!: string;
  @Matches(/^#[0-9a-fA-F]{6}$/) secondColor!: string;
}
class OpponentDto { @IsString() @Length(1,100) name!: string; }
class StadiumDto extends OpponentDto {
  @IsString() @Length(1,255) street!: string;
  @IsString() @Length(1,100) town!: string;
  @IsBoolean() parking!: boolean;
}

@Controller('club')
@UseGuards(JwtAuthGuard)
export class ClubController {
  constructor(private readonly db: DataSource, private readonly seasons: SaisonsService) {}
  private staff(req: Request, adminOnly = false) {
    if (adminOnly ? req.user?.role !== 'admin' : !['admin','coach','staff','coach_player'].includes(req.user?.role ?? ''))
      throw new ForbiddenException('Action non autorisée.');
  }
  private id(id: number) {
    if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw new BadRequestException('Identifiant invalide.');
    return id;
  }
  private date(value: string) {
    const parsed = new Date(value);
    if (isNaN(parsed.getTime())) throw new BadRequestException('Date invalide.');
    const parts = value.slice(0,10).split('-').map(Number);
    const utc = new Date(Date.UTC(parts[0],parts[1]-1,parts[2]));
    if (utc.toISOString().slice(0,10) !== value.slice(0,10)) throw new BadRequestException('Date inexistante.');
    return value;
  }
  private async player(id: number) {
    const [user] = await this.db.query('SELECT id_user FROM users WHERE id_user=$1 AND role IN ($2,$3)', [this.id(id),'player','coach_player']);
    if (!user) throw new NotFoundException('Joueur introuvable.');
  }
  @Get('info') async info() {
    const [club] = await this.db.query('SELECT * FROM mainclub ORDER BY id_club LIMIT 1');
    return club ?? null;
  }
  @Put('info') async saveInfo(@Body() dto: ClubDto, @Req() req: Request) {
    this.staff(req,true);
    return this.db.transaction(async manager => {
      await manager.query('SELECT pg_advisory_xact_lock(716204, 3)');
      const [club] = await manager.query('SELECT id_club FROM mainclub ORDER BY id_club LIMIT 1');
      const values = [dto.name.trim(),dto.registrationNumber,dto.email,dto.headOffice,dto.president,dto.vicePresident,dto.mainColor,dto.secondColor];
      if (club) return (await manager.query('UPDATE mainclub SET name=$1,registration_number=$2,email_club=$3,head_office=$4,president_name=$5,vice_president_name=$6,main_color_hex=$7,second_color_hex=$8 WHERE id_club=$9 RETURNING *',[...values,club.id_club]))[0];
      return (await manager.query('INSERT INTO mainclub(name,registration_number,email_club,head_office,president_name,vice_president_name,main_color_hex,second_color_hex) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',values))[0];
    });
  }
  @Get('trainings') async trainings(@Query('seasonId') season: string, @Req() req: Request) {
    const s=await this.seasons.verifySeasonAccess(season,req.user?.role);
    return this.db.query('SELECT t.*,a.user_training_status AS my_status FROM trainings t LEFT JOIN training_attendance a ON a.id_training=t.id_training AND a.id_user=$2 WHERE t.id_saison=$1 ORDER BY date_ DESC',[s.idSaison,req.user!.idUser]);
  }
  @Post('trainings') async createTraining(@Body() dto: TrainingDto,@Req() req: Request) {
    this.staff(req); await this.seasons.verifySeasonAccess(dto.seasonId,req.user?.role);
    return (await this.db.query('INSERT INTO trainings(name,date_,training_status,id_saison) VALUES($1,$2,$3,$4) RETURNING *',[dto.name.trim(),this.date(dto.date),dto.status,dto.seasonId]))[0];
  }
  @Put('trainings/:id') async updateTraining(@Param('id',ParseIntPipe) id: number,@Body() dto: TrainingDto,@Req() req: Request) {
    this.staff(req); await this.seasons.verifySeasonAccess(dto.seasonId,req.user?.role);
    const [existing]=await this.db.query('SELECT id_saison FROM trainings WHERE id_training=$1',[this.id(id)]);
    if(!existing) throw new NotFoundException('Entraînement introuvable.');
    if(existing.id_saison!==dto.seasonId) throw new BadRequestException('Le changement de saison est interdit.');
    return (await this.db.query('UPDATE trainings SET name=$1,date_=$2,training_status=$3 WHERE id_training=$4 RETURNING *',[dto.name.trim(),this.date(dto.date),dto.status,id]))[0];
  }
  @Get('trainings/:id/attendance') async attendance(@Param('id',ParseIntPipe) id:number,@Req() req:Request) {
    const [training]=await this.db.query('SELECT * FROM trainings WHERE id_training=$1',[this.id(id)]);
    if(!training) throw new NotFoundException('Entraînement introuvable.');
    await this.seasons.verifySeasonAccess(training.id_saison,req.user?.role);
    const self=req.user!.role==='player';
    return this.db.query(`SELECT u.id_user,u.username,u.first_name,u.last_name,a.user_training_status FROM users u LEFT JOIN training_attendance a ON a.id_user=u.id_user AND a.id_training=$1 WHERE u.role IN ('player','coach_player') AND ($2::integer IS NULL OR u.id_user=$2) ORDER BY u.id_user`,[id,self?req.user!.idUser:null]);
  }
  @Put('trainings/:id/attendance/:userId') async saveAttendance(@Param('id',ParseIntPipe) id:number,@Param('userId',ParseIntPipe) userId:number,@Body() dto:AttendanceDto,@Req() req:Request) {
    this.id(id); this.id(userId);
    const self=req.user!.role==='player';
    if(self && (userId!==req.user!.idUser || dto.status==='present')) throw new ForbiddenException('Action non autorisée.');
    if(!self) this.staff(req);
    await this.player(userId);
    return this.db.transaction(async manager=>{
      const [t]=await manager.query('SELECT * FROM trainings WHERE id_training=$1 FOR UPDATE',[id]);
      if(!t) throw new NotFoundException('Entraînement introuvable.');
      await this.seasons.verifySeasonAccess(t.id_saison,req.user?.role);
      if(t.training_status==='cancelled') throw new BadRequestException('Entraînement annulé.');
      if(self && (t.training_status!=='scheduled' || new Date(t.date_)<=new Date())) throw new ForbiddenException('La réponse est clôturée.');
      return (await manager.query('INSERT INTO training_attendance(id_training,id_user,user_training_status) VALUES($1,$2,$3) ON CONFLICT(id_user,id_training) DO UPDATE SET user_training_status=EXCLUDED.user_training_status RETURNING *',[id,userId,dto.status]))[0];
    });
  }
  @Get('administration') async administration(@Query('seasonId') season:string,@Req() req:Request) {
    const s=await this.seasons.verifySeasonAccess(season,req.user?.role);
    // Financial and licence details are visible only to the administrator or their owner.
    const owner=req.user!.role==='admin'?null:req.user!.idUser;
    return this.db.query(`SELECT u.id_user,u.username,u.first_name,u.last_name,m.amount,m.status AS payment_status,m.payment_date,a.affiliation_number,a.status AS affiliation_status,a.affiliation_date FROM users u LEFT JOIN membership m ON m.id_user=u.id_user AND m.id_saison=$1 LEFT JOIN affiliations a ON a.id_user=u.id_user AND a.id_saison=$1 WHERE u.role IN ('player','coach_player') AND ($2::integer IS NULL OR u.id_user=$2) ORDER BY u.id_user`,[s.idSaison,owner]);
  }
  @Put('membership') async membership(@Body() dto:MembershipDto,@Req() req:Request) {
    this.staff(req,true); await this.player(dto.userId); await this.seasons.verifySeasonAccess(dto.seasonId,req.user?.role);
    if(dto.status==='paid'&&!dto.paymentDate) throw new BadRequestException('Date de paiement requise.');
    if(dto.paymentDate) this.date(dto.paymentDate);
    return (await this.db.query('INSERT INTO membership(id_user,id_saison,amount,status,payment_date) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id_saison,id_user) DO UPDATE SET amount=EXCLUDED.amount,status=EXCLUDED.status,payment_date=EXCLUDED.payment_date RETURNING *',[dto.userId,dto.seasonId,dto.amount,dto.status,dto.status==='paid'?dto.paymentDate:null]))[0];
  }
  @Put('affiliation') async affiliation(@Body() dto:AffiliationDto,@Req() req:Request) {
    this.staff(req,true); await this.player(dto.userId); await this.seasons.verifySeasonAccess(dto.seasonId,req.user?.role);
    return (await this.db.query('INSERT INTO affiliations(id_user,id_saison,affiliation_number,status,affiliation_date) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id_saison,id_user) DO UPDATE SET affiliation_number=EXCLUDED.affiliation_number,status=EXCLUDED.status,affiliation_date=EXCLUDED.affiliation_date RETURNING *',[dto.userId,dto.seasonId,dto.number,dto.status,this.date(dto.date)]))[0];
  }
  @Post('opponents') async opponent(@Body() dto:OpponentDto,@Req() req:Request) { this.staff(req); return (await this.db.query('INSERT INTO opponents(name) VALUES($1) RETURNING *',[dto.name.trim()]))[0]; }
  @Post('stadiums') async stadium(@Body() dto:StadiumDto,@Req() req:Request) { this.staff(req); return (await this.db.query('INSERT INTO stadium(name,street,town,parking) VALUES($1,$2,$3,$4) RETURNING *',[dto.name.trim(),dto.street,dto.town,dto.parking]))[0]; }
}
