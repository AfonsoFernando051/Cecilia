import type { MomentTemplate } from '@missa/domain';

export interface MomentTemplateRepository {
  /** Os da conta, do mais recente para o mais antigo. */
  listOf(ownerId: string): Promise<MomentTemplate[]>;
  /** Serializa as criações da conta até o fim da transação, para o limite valer. */
  lockOwner(ownerId: string): Promise<void>;
  count(ownerId: string): Promise<number>;
  /** `null` se não existe ou é de outra conta: as duas respostas são iguais para quem pede. */
  find(templateId: string, ownerId: string, lock?: 'write'): Promise<MomentTemplate | null>;
  insert(template: MomentTemplate, ownerId: string): Promise<void>;
  replace(template: MomentTemplate): Promise<void>;
  delete(templateId: string): Promise<void>;
  /** Na eliminação da conta (ADR-022). */
  deleteAllOf(ownerId: string): Promise<void>;
}
