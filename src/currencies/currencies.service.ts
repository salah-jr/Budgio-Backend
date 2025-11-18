import { Injectable } from "@nestjs/common";
import currenciesData from "../../constants/currencies.min.json";

@Injectable()
export class CurrenciesService {
	getCurrencies() {
		return currenciesData;
	}
}
