import { AiMessageRole, Prisma } from '@prisma/client';
import { prisma } from '@/config/database';

export const aiRepository = {
  async createConversation(userId: string, title: string, tripId?: string) {
    return prisma.aiConversation.create({
      data: {
        userId,
        title,
        ...(tripId && { tripId }),
      },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  },

  async findConversationsByUser(userId: string) {
    return prisma.aiConversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
  },

  async findConversationById(id: string) {
    return prisma.aiConversation.findUnique({
      where: { id },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  },

  async appendMessage(data: {
    conversationId: string;
    role: AiMessageRole;
    content: string;
    structuredPlan?: Prisma.InputJsonValue;
  }) {
    const message = await prisma.aiMessage.create({
      data: {
        conversationId: data.conversationId,
        role: data.role,
        content: data.content,
        ...(data.structuredPlan !== undefined && {
          structuredPlan: data.structuredPlan,
        }),
      },
    });

    await prisma.aiConversation.update({
      where: { id: data.conversationId },
      data: { updatedAt: new Date() },
    });

    return message;
  },

  async linkTrip(conversationId: string, tripId: string) {
    return prisma.aiConversation.update({
      where: { id: conversationId },
      data: { tripId },
    });
  },
};
