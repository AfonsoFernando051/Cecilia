import type { User } from '@missa/domain';
import { Body, Controller, Get, Inject, Module, Post } from '@nestjs/common';
import { z } from 'zod';
import { DatabaseModule } from '../database/database';
import { CurrentUser } from '../identity';
import { Ministries } from './ministries';

const createMinistrySchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  community: z.string().trim().max(160),
});

@Controller('ministries')
class MinistriesController {
  constructor(@Inject(Ministries) private readonly ministries: Ministries) {}

  @Get()
  listMine(@CurrentUser() user: User) {
    return this.ministries.listFor(user.id);
  }

  @Post()
  create(
    @CurrentUser() user: User,
    @Body({ schema: createMinistrySchema }) input: z.infer<typeof createMinistrySchema>,
  ) {
    return this.ministries.create(user.id, input);
  }
}

@Module({
  imports: [DatabaseModule],
  controllers: [MinistriesController],
  providers: [Ministries],
})
export class MinistriesModule {}
