import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Endpoint, HistoryBuilder } from 'src/decorators.js';
import { BulkIdResponseDto } from 'src/dtos/asset-ids.response.dto.js';
import type { AuthDto } from 'src/dtos/auth.dto.js';
import { DateReviewResolveDto, DateReviewResponseDto, DateReviewSearchDto } from 'src/dtos/date-review.dto.js';
import { ApiTag, Permission } from 'src/enum.js';
import { Auth, Authenticated } from 'src/middleware/auth.guard.js';
import { DateReviewService } from 'src/services/date-review.service.js';

@ApiTags(ApiTag.DateReview)
@Controller('date-review')
export class DateReviewController {
  constructor(private service: DateReviewService) {}

  @Get()
  @Authenticated({ permission: Permission.AssetRead })
  @Endpoint({
    summary: 'Retrieve date mismatches',
    description: 'Retrieve owned assets with a filename that contains a different date than the stored one.',
    history: HistoryBuilder.v4().alpha('v4.0.0'),
  })
  getDateMismatches(@Auth() auth: AuthDto, @Query() dto: DateReviewSearchDto): Promise<DateReviewResponseDto[]> {
    return this.service.getMismatches(auth, dto);
  }

  @Post('resolve')
  @HttpCode(HttpStatus.OK)
  @Authenticated({ permission: Permission.AssetUpdate })
  @Endpoint({
    summary: 'Resolve date mismatches',
    description: 'Set an individual date and time for each of the given assets.',
    history: HistoryBuilder.v4().alpha('v4.0.0'),
  })
  resolveDateMismatches(@Auth() auth: AuthDto, @Body() dto: DateReviewResolveDto): Promise<BulkIdResponseDto[]> {
    return this.service.resolve(auth, dto);
  }
}
