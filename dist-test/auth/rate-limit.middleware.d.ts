import { NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { RateLimitService } from './rate-limit.service';
export declare class RateLimitMiddleware implements NestMiddleware {
    private readonly rates;
    constructor(rates: RateLimitService);
    use(request: Request, response: Response, next: NextFunction): Promise<void>;
}
