import { Body, Controller, Get, Param, Post, Put, Query, Req } from '@nestjs/common';
import { Request } from 'express';
import { QuoteService, CreateQuoteDto, UpdateQuoteDto } from '../services/quote.service';
import { ok } from '../utils/response';

@Controller('quotes')
export class QuoteController {
  constructor(private readonly service: QuoteService) {}

  @Get()
  async list(@Query('projectId') projectId?: string) {
    return ok(await this.service.findAll(projectId));
  }

  @Get('phase/:designPhaseId')
  async listByPhase(@Param('designPhaseId') designPhaseId: string) {
    return ok(await this.service.findByPhase(designPhaseId));
  }

  @Get(':id')
  async detail(@Param('id') id: string) {
    return ok(await this.service.findOne(id));
  }

  @Post()
  async create(@Body() body: CreateQuoteDto, @Req() req: Request) {
    return ok(await this.service.create(body, req.user?.id ?? 'demo-designer'), '报价单已创建');
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() body: UpdateQuoteDto, @Req() req: Request) {
    return ok(await this.service.update(id, body, req.user?.id ?? 'demo-designer'), '报价单已更新');
  }

  @Post(':id/submit')
  async submit(@Param('id') id: string, @Req() req: Request) {
    return ok(await this.service.submit(id, req.user?.id ?? 'demo-designer'), '报价单已提交');
  }

  @Post(':id/confirm')
  async confirm(@Param('id') id: string, @Req() req: Request) {
    return ok(await this.service.confirm(id, req.user?.id ?? 'demo-owner'), '报价单已确认');
  }

  @Post(':id/reject')
  async reject(@Param('id') id: string, @Body() body: { reason: string }, @Req() req: Request) {
    return ok(await this.service.reject(id, body.reason, req.user?.id ?? 'demo-owner'), '报价单已驳回');
  }
}
