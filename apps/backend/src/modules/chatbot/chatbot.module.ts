import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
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

@Module({
  imports: [AuthModule],
  controllers: [ChatbotController, PublicFaqController, AdminFaqController],
  providers: [
    ChatbotRepository,
    ChatbotToolsService,
    MockChatProvider,
    GeminiChatProvider,
    {
      provide: CHAT_PROVIDER,
      useFactory: (mock: MockChatProvider, gemini: GeminiChatProvider) =>
        process.env.CHAT_PROVIDER === 'GEMINI' ? gemini : mock,
      inject: [MockChatProvider, GeminiChatProvider],
    },
    ChatbotService,
  ],
})
export class ChatbotModule {}
