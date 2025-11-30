import { Injectable } from '@nestjs/common';
import currenciesData from '../../constants/currencies.min.json';

import { PaginationDto } from '../common/dto/pagination.dto';

@Injectable()
export class CurrenciesService {
  getCurrencies(paginationDto: PaginationDto) {
    const { page = 1, limit = 10, search } = paginationDto;
    let currencies = Object.entries(currenciesData).map(([code, details]) => ({
      code,
      ...(details as any),
    }));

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
