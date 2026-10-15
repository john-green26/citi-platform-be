import { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
export declare class SafeExceptionFilter implements ExceptionFilter {
    catch(exception: unknown, host: ArgumentsHost): void;
}
