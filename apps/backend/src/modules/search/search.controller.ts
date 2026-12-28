import { Controller, Get, Query } from '@nestjs/common';
import { PublicCache } from '../../common/public-cache.interceptor.js';
import { AutocompleteQueryDto, SearchStaysDto } from './dto/search.dto.js';
import { SearchService } from './search.service.js';

@Controller('search')
export class SearchController {
  constructor(private readonly service: SearchService) {}

  @Get()
  @PublicCache()
  searchStays(@Query() query: SearchStaysDto) {
    return this.service.searchStays(query);
  }

  @Get('autocomplete')
  @PublicCache()
  autocomplete(@Query() query: AutocompleteQueryDto) {
    return this.service.autocomplete(query.q);
  }
}
