import { Injectable } from '@nestjs/common';
import currenciesData from '../../constants/currencies.min.json';

import { PaginationDto } from '../common/dto/pagination.dto';

export interface CurrencyInfo {
  name: string;
  symbol: string;
  symbol_native: string;
  demonym?: string;
}

export interface Currency extends CurrencyInfo {
  code: string;
}

@Injectable()
export class CurrenciesService {
  getCurrencies(paginationDto: PaginationDto) {
    const { page = 1, limit = 10, search } = paginationDto;
    const typedCurrenciesData = currenciesData as Record<string, CurrencyInfo>;

    let currencies: Currency[] = Object.entries(typedCurrenciesData).map(
      ([code, details]) => ({
        code,
        ...details,
      }),
    );

    if (search) {
      const searchLower = search.toLowerCase();
      currencies = currencies.filter(
        (currency) =>
          currency.code.toLowerCase().includes(searchLower) ||
          currency.name.toLowerCase().includes(searchLower) ||
          currency.symbol.toLowerCase().includes(searchLower),
      );
    }

    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedCurrencies = currencies.slice(startIndex, endIndex);

    return {
      data: paginatedCurrencies,
      meta: {
        total: currencies.length,
        page,
        limit,
        totalPages: Math.ceil(currencies.length / limit),
      },
    };
  }
}
