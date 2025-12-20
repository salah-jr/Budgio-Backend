import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import helmet from 'helmet';
import session from 'express-session';
import compression from 'compression';
import { Logger } from 'nestjs-pino';
import { Request, Response } from 'express';

function shouldCompress(req: Request, res: Response) {
  if (req.url.includes('/api/ai-advisor/chat')) {
    return false;
  }
  return compression.filter(req, res);
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  app.useLogger(app.get(Logger));

  app.use(
    compression({
      filter: shouldCompress,
    }),
  );

  const TEN_MINUTES = 10 * 60 * 1000;

  app.use(helmet());

  app.use(
    session({
      secret:
        process.env.SESSION_SECRET ||
        'budgio-session-secret-key-change-in-production',
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        maxAge: TEN_MINUTES,
      },
    }),
  );

  app.enableVersioning({
    type: VersioningType.HEADER,
    header: 'X-API-Version',
  });

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  app.enableCors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3001',
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  const config = new DocumentBuilder()
    .setTitle('Budgio API')
    .setDescription('The Budgio API description')
    .setVersion('1.0')
    .addTag('Budgio')
    .addBearerAuth()
    .build();

  const documentFactory = () => SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('api', app, documentFactory, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  await app.listen(process.env.PORT ?? 3000, '0.0.0.0');
}
void bootstrap();
