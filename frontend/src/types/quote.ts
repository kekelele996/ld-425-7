import { BudgetCategory, QuoteStatus } from './enums';
import { RenovationProject } from './project';
import { DesignPhase } from './design';

export interface QuoteItem {
  id: string;
  quoteId: string;
  category: BudgetCategory;
  name: string;
  description?: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  sortOrder: number;
}

export interface Quote {
  id: string;
  projectId: string;
  project?: RenovationProject;
  designPhaseId: string;
  designPhase?: DesignPhase;
  designerId: string;
  status: QuoteStatus;
  version: number;
  totalAmount: number;
  remark?: string;
  ownerConfirmTime?: Date;
  rejectReason?: string;
  items: QuoteItem[];
  createdAt: Date;
  updatedAt: Date;
}

export interface QuoteItemForm {
  id?: string;
  category: BudgetCategory;
  name: string;
  description?: string;
  quantity: number;
  unitPrice: number;
  sortOrder?: number;
}

export interface CreateQuoteForm {
  projectId: string;
  designPhaseId: string;
  designerId: string;
  remark?: string;
  items: QuoteItemForm[];
}

export interface UpdateQuoteForm {
  remark?: string;
  items?: QuoteItemForm[];
}
