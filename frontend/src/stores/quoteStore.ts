import { create } from 'zustand';
import { quoteApi } from '../api/quote';
import { Quote, CreateQuoteForm, UpdateQuoteForm } from '../types';

interface QuoteState {
  quotes: Quote[];
  selectedQuote: Quote | null;
  fetchQuotes: (projectId?: string) => Promise<void>;
  fetchQuoteDetail: (id: string) => Promise<void>;
  createQuote: (data: CreateQuoteForm) => Promise<void>;
  updateQuote: (id: string, data: UpdateQuoteForm) => Promise<void>;
  submitQuote: (id: string) => Promise<void>;
  confirmQuote: (id: string) => Promise<void>;
  rejectQuote: (id: string, reason: string) => Promise<void>;
  selectQuote: (quote: Quote | null) => void;
}

export const useQuoteStore = create<QuoteState>((set, get) => ({
  quotes: [],
  selectedQuote: null,

  async fetchQuotes(projectId) {
    set({ quotes: await quoteApi.list(projectId) });
  },

  async fetchQuoteDetail(id) {
    const quote = await quoteApi.detail(id);
    set({ selectedQuote: quote });
  },

  async createQuote(data) {
    await quoteApi.create(data);
    await get().fetchQuotes();
  },

  async updateQuote(id, data) {
    await quoteApi.update(id, data);
    await get().fetchQuotes();
  },

  async submitQuote(id) {
    await quoteApi.submit(id);
    await get().fetchQuotes();
  },

  async confirmQuote(id) {
    await quoteApi.confirm(id);
    await get().fetchQuotes();
  },

  async rejectQuote(id, reason) {
    await quoteApi.reject(id, reason);
    await get().fetchQuotes();
  },

  selectQuote(quote) {
    set({ selectedQuote: quote });
  }
}));
