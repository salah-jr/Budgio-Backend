import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { BaseExceptionFilter, HttpAdapterHost } from '@nestjs/core';

@Catch()
export class PayloadTooLargeFilter
  extends BaseExceptionFilter
  implements ExceptionFilter
{
  constructor(protected readonly httpAdapterHost: HttpAdapterHost) {
    super(httpAdapterHost.httpAdapter);
  }

  catch(exception: any, host: ArgumentsHost) {
    const isPayloadTooLarge =
      exception?.type === 'entity.too.large' ||
      exception?.statusCode === HttpStatus.PAYLOAD_TOO_LARGE;

    if (isPayloadTooLarge) {
      const ctx = host.switchToHttp();
      const response = ctx.getResponse();
      response.status(HttpStatus.PAYLOAD_TOO_LARGE).json({
        statusCode: HttpStatus.PAYLOAD_TOO_LARGE,
        message: 'Payload too large',
      });
      return;
    }

    super.catch(exception, host);
  }
}
