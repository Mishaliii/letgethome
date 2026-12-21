import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { ChatCard } from '@letgethome/types';
import type { ChatToolExecutor, ChatToolResult, ChatTurnContext } from './chat-provider.interface.js';
import { ChatbotRepository } from './chatbot.repository.js';

@Injectable()
export class ChatbotToolsService implements ChatToolExecutor {
  constructor(
    private readonly repo: ChatbotRepository,
    private readonly events: EventEmitter2,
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
        return this.createCallbackRequest(args, ctx);
      default:
        return { summary: 'Unknown tool requested.', cards: [] };
    }
  }

  private async searchStays(args: Record<string, unknown>): Promise<ChatToolResult> {
    const city = typeof args.city === 'string' ? args.city : undefined;
    const type = args.type === 'HOURLY' || args.type === 'DAILY' ? args.type : undefined;
    const props = await this.repo.searchStays({ city, type, limit: 4 });

    const cards: ChatCard[] = props.map((p) => {
      const prices = p.rooms.flatMap((r) => r.ratePlans.map((rp) => rp.pricePaise));
      const minPaise = prices.length ? Math.min(...prices) : null;
      return {
        type: 'property',
        title: p.name,
        subtitle: `${p.area.name}, ${p.city.name}${minPaise ? ` • From ₹${Math.round(minPaise / 100)}` : ''}`,
        href: `/stays?q=${encodeURIComponent(p.city.name)}`,
        meta: { referenceCode: p.referenceCode, verified: p.verified },
      };
    });

    return {
      summary: props.length
        ? `Found ${props.length} active stay(s): ${props.map((p) => `${p.name} (${p.referenceCode})`).join(', ')}.`
        : 'No active stays matched that search.',
      cards,
    };
  }

  private async getProperty(args: Record<string, unknown>): Promise<ChatToolResult> {
    const idOrRef = typeof args.propertyId === 'string' ? args.propertyId : '';
    if (!idOrRef) return { summary: 'Property reference is required.', cards: [] };
    const prop = await this.repo.findPropertyByRefOrId(idOrRef);
    if (!prop) return { summary: 'Property not found.', cards: [] };

    const card: ChatCard = {
      type: 'property',
      title: prop.name,
      subtitle: `${prop.area.name}, ${prop.city.name} • ${prop.rooms.length} room(s)`,
      href: `/stays?q=${encodeURIComponent(prop.city.name)}`,
      meta: { referenceCode: prop.referenceCode, verified: prop.verified },
    };
    return { summary: `${prop.name} (${prop.referenceCode}) in ${prop.area.name}, ${prop.city.name}.`, cards: [card] };
  }

  private async checkAvailability(args: Record<string, unknown>): Promise<ChatToolResult> {
    const idOrRef = typeof args.propertyId === 'string' ? args.propertyId : '';
    const prop = idOrRef ? await this.repo.findPropertyByRefOrId(idOrRef) : null;
    if (!prop) {
      return this.searchStays({ city: typeof args.city === 'string' ? args.city : undefined });
    }
    const cards: ChatCard[] = prop.rooms.slice(0, 3).map((r) => ({
      type: 'availability',
      title: `${prop.name} — ${r.name}`,
      subtitle: `Up to ${r.maxGuests} guests • ${r.ratePlans.length} rate plan(s)`,
      href: `/stays?q=${encodeURIComponent(prop.city.name)}`,
      meta: { referenceCode: prop.referenceCode },
    }));
    return { summary: `${prop.name} has ${prop.rooms.length} active room(s).`, cards };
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

  private async createCallbackRequest(
    args: Record<string, unknown>,
    ctx: ChatTurnContext,
  ): Promise<ChatToolResult> {
    if (args.confirmed !== true || !ctx.confirmedCallback) {
      return {
        summary: 'Please confirm your name and phone number before I submit a callback request.',
        cards: [],
      };
    }
    const name = ctx.confirmedCallback.name.trim();
    const phone = ctx.confirmedCallback.phone.trim();
    if (name.length < 2 || phone.length < 7) {
      return { summary: 'A valid name and phone number are required for a callback.', cards: [] };
    }
    const row = await this.repo.createCallback({
      userId: ctx.userId,
      name,
      phone,
      preferredTime: ctx.confirmedCallback.preferredTime?.trim() || null,
      city: ctx.confirmedCallback.city?.trim() || null,
      topic: ctx.confirmedCallback.topic?.trim() || 'Chatbot escalation',
    });
    this.events.emit('callback.created', {
      callbackId: row.id,
      name: row.name,
      phone: row.phone,
      preferredTime: row.preferredTime,
      city: row.city,
      topic: row.topic,
    });
    return {
      summary: `Callback request ${row.id} submitted. Our team will contact you shortly.`,
      cards: [{ type: 'callback', title: 'Callback Requested', subtitle: `${row.name} (${row.phone})`, meta: { id: row.id } }],
    };
  }
}
