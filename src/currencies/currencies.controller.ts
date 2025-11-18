import { Controller, Get } from "@nestjs/common";
import { CurrenciesService } from "./currencies.service";
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from "@nestjs/swagger";

@ApiTags("currencies")
@Controller("currencies")
export class CurrenciesController {
	constructor(private readonly currenciesService: CurrenciesService) {}

	@Get()
	@ApiOperation({ summary: "Get all currencies" })
	@ApiBearerAuth()
	@ApiResponse({
		status: 200,
		description: "Returns all available currencies with their symbols and details",
	})
	getCurrencies() {
		return this.currenciesService.getCurrencies();
	}
}
