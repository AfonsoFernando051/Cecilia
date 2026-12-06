import { Module } from '@nestjs/common';
import { CatalogModule, PublishedCatalog } from '../catalog';
import { LiturgyController } from './api/liturgy.controller';
import { Suggestions } from './application/suggestions';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [CatalogModule],
  controllers: [LiturgyController],
  providers: [
    {
      provide: Suggestions,
      inject: [PublishedCatalog],
      useFactory: (catalog: PublishedCatalog) => new Suggestions(catalog),
    },
  ],
})
export class LiturgyModule {}
