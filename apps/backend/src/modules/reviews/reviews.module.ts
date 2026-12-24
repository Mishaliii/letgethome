import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { FetchGooglePlacesClient, GOOGLE_PLACES_CLIENT, GoogleReviewsService } from './google-reviews.service.js';
import { ReviewsController } from './reviews.controller.js';
import { ReviewsRepository } from './reviews.repository.js';
import { ReviewsService } from './reviews.service.js';

@Module({
  imports: [AuthModule],
  controllers: [ReviewsController],
  providers: [
    ReviewsRepository,
    ReviewsService,
    GoogleReviewsService,
    { provide: GOOGLE_PLACES_CLIENT, useClass: FetchGooglePlacesClient },
  ],
  exports: [GoogleReviewsService],
})
export class ReviewsModule {}
