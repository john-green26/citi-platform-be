import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RateLimitCounter, RateLimitCounterSchema } from '../wealth/schemas';
import { RateLimitMiddleware } from './rate-limit.middleware';
import { RateLimitService } from './rate-limit.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: RateLimitCounter.name, schema: RateLimitCounterSchema },
    ]),
  ],
  providers: [RateLimitService, RateLimitMiddleware],
  exports: [RateLimitService, RateLimitMiddleware],
})
export class RateLimitModule {}
