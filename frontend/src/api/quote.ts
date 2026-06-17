import { apiPaths } from '../constants/apiPaths';
import { Quote, CreateQuoteForm, UpdateQuoteForm } from '../types';
import { request } from '../utils/request';

export const quoteApi = {
  list: (projectId?: string) =>
    request.get<unknown, Quote[]>(apiPaths.quotes, { params: { projectId } }),

  listByPhase: (designPhaseId: string) =>
    request.get<unknown, Quote[]>(`${apiPaths.quotes}/phase/${designPhaseId}`),

  detail: (id: string) =>
    request.get<unknown, Quote>(`${apiPaths.quotes}/${id}`),

  create: (data: CreateQuoteForm) =>
    request.post<unknown, Quote>(apiPaths.quotes, data),

  update: (id: string, data: UpdateQuoteForm) =>
    request.put<unknown, Quote>(`${apiPaths.quotes}/${id}`, data),

  submit: (id: string) =>
    request.post<unknown, Quote>(`${apiPaths.quotes}/${id}/submit`),

  confirm: (id: string) =>
    request.post<unknown, Quote>(`${apiPaths.quotes}/${id}/confirm`),

  reject: (id: string, reason: string) =>
    request.post<unknown, Quote>(`${apiPaths.quotes}/${id}/reject`, { reason })
};
