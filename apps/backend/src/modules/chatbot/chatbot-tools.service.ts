import { Inject, Injectable } from '@nestjs/common';
import { RatePlanType, type ChatCard } from '@letgethome/types';
import type { ChatToolExecutor, ChatToolResult, ChatTurnContext } from './chat-provider.interface.js';
import { ChatbotRepository } from './chatbot.repository.js';
import {
  CHAT_AVAILABILITY_READER,
  CHAT_PROPERTY_READER,
  CHAT_SEARCH_READER,
  type AvailabilityReader,
  type PropertyReader,
  type SearchReader,
} from './read-only.interfaces.js';

@Injectable()
export class ChatbotToolsService implements ChatToolExecutor {
  constructor(
    private readonly repo: ChatbotRepository,
    @Inject(CHAT_SEARCH_READER) private readonly searchReader: SearchReader,
    @Inject(CHAT_AVAILABILITY_READER) private readonly availabilityReader: AvailabilityReader,
    @Inject(CHAT_PROPERTY_READER) private readonly propertyReader: PropertyReader,
  ) {}

  async execute(name: string, args: Record<string, unknown>, ctx: ChatTurnContext): Promise<ChatToolResult> {
    switch (name) {
      case 'search_stays':
        return this.searchStays(args);
      case 'get_property':
        return this.getProperty(args);
      case 'check_availability':
        return this.checkAvailability(args);
      case 'get_policy':
        return this.getPolicy();
      case 'list_my_bookings':
        return this.listMyBookings(ctx);
      case 'create_callback_request':
        return this.promptCallbackConfirmation();
      default:
        return { summary: 'Unknown tool requested.', cards: [] };
    }
  }

  private async searchStays(args: Record<string, unknown>): Promise<ChatToolResult> {
    const city = typeof args.city === 'string' ? args.city : undefined;
    const type =
      args.type === 'HOURLY'
        ? RatePlanType.HOURLY
        : args.type === 'DAILY'
          ? RatePlanType.DAILY
          : undefined;
    const res = await this.searchReader.searchStays({ q: city, type, limit: 4 });

    const cards: ChatCard[] = res.items.map((p) => {
      const price = p.minHourlyPaise ?? p.minDailyPaise;
      return {
        type: 'property',
        title: p.name,
        subtitle: `${p.areaName}, ${p.cityName}${price ? ` • From ₹${Math.round(price / 100)}` : ''}`,
        href: `/stays/${p.id}`,
        meta: { verified: p.verified },
      };
    });

    return {
      summary: res.items.length
        ? `Found ${res.items.length} active stay(s): ${res.items.map((p) => p.name).join(', ')}.`
        : 'No active stays matched that search.',
      cards,
    };
  }

  private async getProperty(args: Record<string, unknown>): Promise<ChatToolResult> {
    const idOrRef = typeof args.propertyId === 'string' ? args.propertyId : '';
    if (!idOrRef) return { summary: 'Property reference is required.', cards: [] };
    try {
      const prop = await this.propertyReader.getPublicProperty(idOrRef);
      const card: ChatCard = {
        type: 'property',
        title: prop.name,
        subtitle: `${prop.area.name}, ${prop.city.name} • ${prop.rooms.length} room(s)`,
        href: `/stays/${prop.id}`,
        meta: { verified: prop.verified },
      };
      return { summary: `${prop.name} in ${prop.area.name}, ${prop.city.name}.`, cards: [card] };
    } catch {
      return { summary: 'Property not found.', cards: [] };
    }
  }

  private async checkAvailability(args: Record<string, unknown>): Promise<ChatToolResult> {
    const idOrRef = typeof args.propertyId === 'string' ? args.propertyId : '';
    if (!idOrRef) {
      return this.searchStays({ city: typeof args.city === 'string' ? args.city : undefined });
    }
    try {
      const tomorrow = new Date(Date.now() + 86_400_000);
      tomorrow.setUTCHours(8, 30, 0, 0);
      const avail = await this.availabilityReader.getPropertyAvailability(idOrRef, {
        type: args.type === 'DAILY' ? RatePlanType.DAILY : RatePlanType.HOURLY,
        startAt: tomorrow.toISOString(),
        hours: 3,
      });
      const cards: ChatCard[] = avail.availableRooms.slice(0, 3).map((r) => ({
        type: 'availability',
        title: r.name,
        subtitle: `${r.roomType} • Up to ${r.maxGuests} guests • ${r.ratePlans.length} rate plan(s)`,
        href: `/stays/${avail.propertyId}`,
      }));
      return {
        summary: `${avail.availableRooms.length} room(s) available for the checked slot.`,
        cards,
      };
    } catch {
      return { summary: 'Unable to check availability for that property.', cards: [] };
    }
  }

  private async getPolicy(): Promise<ChatToolResult> {
    const map = await this.repo.getPolicySettings();
    const gstBps = Number(map.get('gst_rate_bps') ?? 1200);
    const holdMin = Number(map.get('hold_window_minutes') ?? 10);
    const bufferMin = Number(map.get('cleaning_buffer_minutes') ?? 60);
    const checkIn = String(map.get('daily_checkin_time') ?? '12:00');
    const checkOut = String(map.get('daily_checkout_time') ?? '11:00');
    const summary = `Check-in ${checkIn}, check-out ${checkOut}, hold ${holdMin}m, cleaning buffer ${bufferMin}m, GST ${gstBps / 100}%.`;
    return {
      summary,
      cards: [{ type: 'policy', title: 'Stay & Booking Policies', subtitle: summary }],
    };
  }

  private async listMyBookings(ctx: ChatTurnContext): Promise<ChatToolResult> {
    if (!ctx.userId) {
      return { summary: 'Please sign in to view your bookings.', cards: [] };
    }
    const bookings = await this.repo.listUserBookings(ctx.userId);
    const cards: ChatCard[] = bookings.map((b) => ({
      type: 'booking',
      title: `${b.referenceCode} — ${b.room.property.name}`,
      subtitle: `${b.status} • ${b.bookingType} • ₹${Math.round(b.totalAmountPaise / 100)}`,
      meta: { bookingId: b.id, status: b.status },
    }));
    return {
      summary: bookings.length
        ? `You have ${bookings.length} recent booking(s).`
        : 'You have no bookings yet.',
      cards,
    };
  }

  // Never writes callbacks from model tool invocations; user confirms via POST /chat/sessions/:id/confirm-callback
  private promptCallbackConfirmation(): ChatToolResult {
    return {
      summary: 'Please use the Talk to a person confirmation form to submit your name and phone number.',
      cards: [
        {
          type: 'callback',
          title: 'Talk to a person',
          subtitle: 'Confirmation required before submitting a callback request.',
          meta: { requiresUserConfirmation: true },
        },
      ],
    };
  }
}
