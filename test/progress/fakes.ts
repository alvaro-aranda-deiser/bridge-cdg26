import type { Consultation, NewConsultation } from '../../src/progress/services/domain/consultation';
import type { ConsultationRepository } from '../../src/progress/services/ports/consultation.repository';
import type { ReceiverNamesPort } from '../../src/progress/services/ports/receiver-names.port';

export class InMemoryConsultationRepository implements ConsultationRepository {
  readonly all: Consultation[] = [];

  async add(consultation: NewConsultation): Promise<void> {
    this.all.push({ ...consultation, id: `c${this.all.length + 1}` });
  }

  async listByAuthor(authorAccountId: string, limit: number): Promise<Consultation[]> {
    return this.all
      .filter((item) => item.authorAccountId === authorAccountId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }
}

export class FakeReceiverNames implements ReceiverNamesPort {
  constructor(private readonly names: Record<string, string> = {}) {}

  async displayNames(accountIds: readonly string[]): Promise<Map<string, string>> {
    return new Map(accountIds.flatMap((id) => (this.names[id] ? [[id, this.names[id]] as [string, string]] : [])));
  }
}
