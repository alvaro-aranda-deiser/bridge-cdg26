import type { Consultation, NewConsultation } from '../domain/consultation';

/** Outbound port: where the consultation counters are kept. */
export interface ConsultationRepository {
  add(consultation: NewConsultation): Promise<void>;
  /** Newest first. Always scoped to one author: nobody reads another person's consultations. */
  listByAuthor(authorAccountId: string, limit: number): Promise<Consultation[]>;
}
