import { INestApplication, ValidationPipe } from '@nestjs/common';
export declare function securityHeaders(): (req: import("http").IncomingMessage, res: import("http").ServerResponse, next: (err?: unknown) => void) => void;
export declare function validationPipe(): ValidationPipe;
export declare function configureApp(app: INestApplication): void;
