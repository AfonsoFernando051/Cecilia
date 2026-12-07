import { Global, Module } from '@nestjs/common';
import { ACCOUNT_MEMBERSHIPS } from './identity';
import { AccountMembershipsOfMinistries, MinistriesModule } from './ministries';

/** Liga a porta que `identity` declara ao adaptador de `ministries`, sem ciclo (ADR-022). */
@Global()
@Module({
  imports: [MinistriesModule],
  providers: [{ provide: ACCOUNT_MEMBERSHIPS, useExisting: AccountMembershipsOfMinistries }],
  exports: [ACCOUNT_MEMBERSHIPS],
})
export class AccountMembershipsModule {}
