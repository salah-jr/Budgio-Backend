import { Body, Controller, Headers, HttpCode, Post } from '@nestjs/common';
import { Public } from '../auth/auth.guard';
import { WebhooksService } from './webhooks.service';

@Controller('api/webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post('revenuecat')
  @Public()
  @HttpCode(200)
  async revenueCat(
    @Body() body: Record<string, unknown>,
    @Headers('authorization') authHeader: string | undefined,
  ): Promise<{ received: boolean }> {
    await this.webhooksService.processRevenueCatEvent(body, authHeader);
    return { received: true };
  }
}
