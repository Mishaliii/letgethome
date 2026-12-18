import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class NotificationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findBookingContext(bookingId: string) {
    return this.prisma.client.booking.findUnique({
      where: { id: bookingId },
      select: {
        id: true,
        referenceCode: true,
        totalAmountPaise: true,
        baseAmountPaise: true,
        guest: { select: { email: true, name: true } },
        room: {
          select: {
            property: {
              select: {
                name: true,
                owner: { select: { user: { select: { email: true, name: true } } } },
              },
            },
          },
        },
      },
    });
  }

  findUserById(userId: string) {
    return this.prisma.client.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true },
    });
  }

  findOwnerById(ownerId: string) {
    return this.prisma.client.ownerProfile.findUnique({
      where: { id: ownerId },
      select: {
        id: true,
        user: { select: { email: true, name: true } },
      },
    });
  }
}
