import { Module } from '@nestjs/common';
import { RandomIds } from './infrastructure/random-ids';
import { SystemClock } from './infrastructure/system-clock';

/** Adaptadores das portas comuns (ADR-018): relógio e identificadores. */
@Module({
  providers: [SystemClock, RandomIds],
  exports: [SystemClock, RandomIds],
})
export class KernelModule {}
