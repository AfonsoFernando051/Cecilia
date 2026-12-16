import { Module } from '@nestjs/common';
import { EntitlementsController } from './api/entitlements.controller';
import { Entitlements } from './application/entitlements';
import { FreePlanForEveryAccount } from './infrastructure/free-plan-for-every-account';

/** Composição dos planos e direitos: liga a fonte do plano de hoje ao caso de uso (ADR-046). */
@Module({
  controllers: [EntitlementsController],
  providers: [
    {
      provide: Entitlements,
      useFactory: () => new Entitlements(new FreePlanForEveryAccount()),
    },
  ],
  exports: [Entitlements],
})
export class EntitlementsModule {}
