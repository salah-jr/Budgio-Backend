import { NestFactory } from "@nestjs/core";
import {
	FastifyAdapter,
	NestFastifyApplication,
} from "@nestjs/platform-fastify";
import { AppModule } from "./app.module";
import { ValidationPipe, VersioningType } from "@nestjs/common";
import helmet from "@fastify/helmet";

async function bootstrap() {
	const app = await NestFactory.create<NestFastifyApplication>(
		AppModule,
		new FastifyAdapter({ logger: true }),
	);

	await app.register(helmet);

	app.enableVersioning({
		type: VersioningType.HEADER,
		header: "X-API-Version",
	});

	app.setGlobalPrefix("api");

	app.useGlobalPipes(new ValidationPipe());

	app.enableCors({
		origin: ["http://localhost:3001"],
		methods: "GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS",
		credentials: true,
	});

	await app.listen(process.env.PORT ?? 3000, "0.0.0.0");
}
bootstrap();
