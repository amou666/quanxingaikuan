import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import * as dotenv from 'dotenv';
import * as path from 'path';

const envPath = path.resolve(__dirname, '..', '..', '..', '.env');
dotenv.config({ path: envPath });

const defaultCorsOrigins = [
  'http://127.0.0.1:5173',
  'http://localhost:5173',
  'http://127.0.0.1:5174',
  'http://localhost:5174',
  'http://127.0.0.1:5175',
  'http://localhost:5175',
];

function parseCsvEnv(value?: string): string[] {
  return (value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function resolveCorsOrigins(): string[] {
  const configuredOrigins = [
    ...parseCsvEnv(process.env.CORS_ORIGINS),
    ...parseCsvEnv(process.env.CLIENT_ORIGIN),
    ...parseCsvEnv(process.env.ADMIN_ORIGIN),
  ];

  if (process.env.NODE_ENV === 'production' && configuredOrigins.length > 0) {
    return Array.from(new Set(configuredOrigins));
  }

  return Array.from(new Set([...defaultCorsOrigins, ...configuredOrigins]));
}

function shouldEnableSwagger(): boolean {
  if (process.env.ENABLE_SWAGGER !== undefined) {
    return process.env.ENABLE_SWAGGER === 'true';
  }
  return process.env.NODE_ENV !== 'production';
}

async function bootstrap() {
  const { AppModule } = await import('./app.module');
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  app.enableCors({
    origin: resolveCorsOrigins(),
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Register global filter and interceptor
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new TransformInterceptor());

  if (shouldEnableSwagger()) {
    const config = new DocumentBuilder()
      .setTitle('FashionAI API')
      .setDescription('FashionAI Fashion Remix Workbench API')
      .setVersion('0.1.0')
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, document);
  }

  const port = process.env.SERVER_PORT || 4000;
  const host = process.env.HOST || process.env.SERVER_HOST || '127.0.0.1';
  await app.listen(port, host);
  console.log(`API server running on http://localhost:${port}`);
  if (shouldEnableSwagger()) {
    console.log(`Swagger docs: http://localhost:${port}/docs`);
  }
}
bootstrap();
