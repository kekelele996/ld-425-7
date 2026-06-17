import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Quote } from '../models/quote.entity';
import { QuoteItem } from '../models/quoteItem.entity';
import { QuoteStatus, BudgetCategory, ProjectStatus } from '../types/enums';
import { AuditLogService } from './auditLog.service';
import { RenovationProject } from '../models/project.entity';
import { BudgetItem } from '../models/budgetItem.entity';
import { calculateVariance } from '../utils/budgetCalculator';

export interface CreateQuoteDto {
  projectId: string;
  designPhaseId: string;
  designerId: string;
  remark?: string;
  items: Array<{
    category: BudgetCategory;
    name: string;
    description?: string;
    quantity: number;
    unitPrice: number;
    sortOrder?: number;
  }>;
}

export interface UpdateQuoteDto {
  remark?: string;
  items?: Array<{
    id?: string;
    category: BudgetCategory;
    name: string;
    description?: string;
    quantity: number;
    unitPrice: number;
    sortOrder?: number;
  }>;
}

@Injectable()
export class QuoteService {
  constructor(
    @InjectRepository(Quote) private readonly quoteRepo: Repository<Quote>,
    @InjectRepository(QuoteItem) private readonly quoteItemRepo: Repository<QuoteItem>,
    @InjectRepository(RenovationProject) private readonly projectRepo: Repository<RenovationProject>,
    @InjectRepository(BudgetItem) private readonly budgetRepo: Repository<BudgetItem>,
    private readonly auditLog: AuditLogService
  ) {}

  findAll(projectId?: string) {
    const where = projectId ? { projectId } : {};
    return this.quoteRepo.find({
      where,
      relations: ['project', 'designPhase', 'items'],
      order: { createdAt: 'DESC' }
    });
  }

  findByPhase(designPhaseId: string) {
    return this.quoteRepo.find({
      where: { designPhaseId },
      relations: ['project', 'designPhase', 'items'],
      order: { version: 'DESC', createdAt: 'DESC' }
    });
  }

  async findOne(id: string) {
    const quote = await this.quoteRepo.findOne({
      where: { id },
      relations: ['project', 'designPhase', 'items']
    });
    if (!quote) {
      throw new NotFoundException('报价单不存在');
    }
    return quote;
  }

  async create(dto: CreateQuoteDto, userId: string) {
    const items = dto.items.map((item, index) => {
      const amount = Number((item.quantity * item.unitPrice).toFixed(2));
      return this.quoteItemRepo.create({
        ...item,
        amount,
        sortOrder: item.sortOrder ?? index
      });
    });

    const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);

    const quote = this.quoteRepo.create({
      projectId: dto.projectId,
      designPhaseId: dto.designPhaseId,
      designerId: dto.designerId,
      status: QuoteStatus.Draft,
      version: 1,
      totalAmount: Number(totalAmount.toFixed(2)),
      remark: dto.remark,
      items
    });

    const saved = await this.quoteRepo.save(quote);
    await this.auditLog.record({ userId, action: 'create_quote', entity: 'Quote', entityId: saved.id });
    return this.findOne(saved.id);
  }

  async update(id: string, dto: UpdateQuoteDto, userId: string) {
    const quote = await this.findOne(id);
    if (quote.status !== QuoteStatus.Draft && quote.status !== QuoteStatus.Rejected) {
      throw new Error('仅草稿或已驳回状态的报价单可编辑');
    }

    if (dto.remark !== undefined) {
      quote.remark = dto.remark;
    }

    if (dto.items && dto.items.length > 0) {
      await this.quoteItemRepo.delete({ quoteId: id });

      const items = dto.items.map((item, index) => {
        const amount = Number((item.quantity * item.unitPrice).toFixed(2));
        return this.quoteItemRepo.create({
          quoteId: id,
          category: item.category,
          name: item.name,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          amount,
          sortOrder: item.sortOrder ?? index
        });
      });

      const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);
      quote.items = items;
      quote.totalAmount = Number(totalAmount.toFixed(2));
      quote.version = quote.version + 1;
    }

    const saved = await this.quoteRepo.save(quote);
    await this.auditLog.record({ userId, action: 'update_quote', entity: 'Quote', entityId: id });
    return this.findOne(saved.id);
  }

  async submit(id: string, userId: string) {
    const quote = await this.findOne(id);
    if (quote.status !== QuoteStatus.Draft && quote.status !== QuoteStatus.Rejected) {
      throw new Error('仅草稿或已驳回状态的报价单可提交');
    }

    quote.status = QuoteStatus.Pending;
    quote.version = quote.version + 1;
    const saved = await this.quoteRepo.save(quote);

    const project = await this.projectRepo.findOneBy({ id: quote.projectId });
    if (project && project.status === ProjectStatus.Designing) {
      project.status = ProjectStatus.Quoting;
      await this.projectRepo.save(project);
    }

    await this.auditLog.record({ userId, action: 'submit_quote', entity: 'Quote', entityId: id });
    return this.findOne(saved.id);
  }

  async confirm(id: string, userId: string) {
    const quote = await this.findOne(id);
    if (quote.status !== QuoteStatus.Pending) {
      throw new Error('仅待确认状态的报价单可确认');
    }

    quote.status = QuoteStatus.Confirmed;
    quote.ownerConfirmTime = new Date();
    const saved = await this.quoteRepo.save(quote);

    await this.syncToContractAndBudget(quote.id, userId);

    await this.auditLog.record({ userId, action: 'confirm_quote', entity: 'Quote', entityId: id });
    return this.findOne(saved.id);
  }

  async reject(id: string, reason: string, userId: string) {
    const quote = await this.findOne(id);
    if (quote.status !== QuoteStatus.Pending) {
      throw new Error('仅待确认状态的报价单可驳回');
    }

    quote.status = QuoteStatus.Rejected;
    quote.rejectReason = reason;
    quote.version = quote.version + 1;
    const saved = await this.quoteRepo.save(quote);

    await this.auditLog.record({ userId, action: 'reject_quote', entity: 'Quote', entityId: id });
    return this.findOne(saved.id);
  }

  private async syncToContractAndBudget(quoteId: string, userId: string) {
    const quote = await this.quoteRepo.findOne({
      where: { id: quoteId },
      relations: ['items']
    });
    if (!quote) return;

    const project = await this.projectRepo.findOneBy({ id: quote.projectId });
    if (project) {
      project.contractAmount = quote.totalAmount;
      project.status = ProjectStatus.InProgress;
      await this.projectRepo.save(project);
      await this.auditLog.record({ userId, action: 'sync_contract_amount', entity: 'Project', entityId: project.id });
    }

    const categoryAmounts = new Map<BudgetCategory, number>();
    for (const item of quote.items) {
      const current = categoryAmounts.get(item.category) || 0;
      categoryAmounts.set(item.category, current + item.amount);
    }

    for (const [category, amount] of categoryAmounts.entries()) {
      const existingBudget = await this.budgetRepo.findOne({
        where: { projectId: quote.projectId, category }
      });

      if (existingBudget) {
        existingBudget.budgetAmount = amount;
        existingBudget.variance = calculateVariance(amount, Number(existingBudget.actualCost));
        await this.budgetRepo.save(existingBudget);
      } else {
        const newBudget = this.budgetRepo.create({
          projectId: quote.projectId,
          category,
          budgetAmount: amount,
          actualCost: 0,
          variance: calculateVariance(amount, 0),
          note: '由报价单同步生成'
        });
        await this.budgetRepo.save(newBudget);
      }
    }

    await this.auditLog.record({ userId, action: 'sync_budget_from_quote', entity: 'Quote', entityId: quoteId });
  }
}
