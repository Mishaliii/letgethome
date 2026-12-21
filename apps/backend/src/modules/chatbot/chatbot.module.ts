import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AvailabilityModule } from '../availability/availability.module.js';
import { AvailabilityService } from '../availability/availability.service.js';
import { PropertiesModule } from '../properties/properties.module.js';
import { PropertiesService } from '../properties/properties.service.js';
import { SearchModule } from '../search/search.module.js';
import { SearchService } from '../search/search.service.js';
import { CHAT_PROVIDER } from './chat-provider.interface.js';
import {
  AdminFaqController,
  ChatbotController,
  PublicFaqController,
} from './chatbot.controller.js';
import { ChatbotRepository } from './chatbot.repository.js';
import { ChatbotService } from './chatbot.service.js';
import { ChatbotToolsService } from './chatbot-tools.service.js';
import { GeminiChatProvider } from './gemini-chat.service.js';
import { MockChatProvider } from './mock-chat.service.js';
import {
  CHAT_AVAILABILITY_READER,
  CHAT_PROPERTY_READER,
  CHAT_SEARCH_READER,
} from './read-only.interfaces.js';

@Module({
  imports: [AuthModule, SearchModule, AvailabilityModule, PropertiesModule],
  controllers: [ChatbotController, PublicFaqController, AdminFaqController],
  providers: [
    ChatbotRepository,
    { provide: CHAT_SEARCH_READER, useExisting: SearchService },
    { provide: CHAT_AVAILABILITY_READER, useExisting: AvailabilityService },
    { provide: CHAT_PROPERTY_READER, useExisting: PropertiesService },
    ChatbotToolsService,
    MockChatProvider,
    GeminiChatProvider,
    {
      provide: CHAT_PROVIDER,
      useFactory: (mock: MockChatProvider, gemini: GeminiChatProvider) => {
        const hasKey = Boolean(process.env.GEMINI_API_KEY?.trim());
        return hasKey && process.env.CHAT_PROVIDER !== 'MOCK' ? gemini : mock;
      },
      inject: [MockChatProvider, GeminiChatProvider],
    },
    ChatbotService,
  ],
})
export class ChatbotModule {}
