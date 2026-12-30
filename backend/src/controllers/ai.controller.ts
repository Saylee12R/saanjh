import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { aiAgentService } from '@/services/ai/ai-agent.service';
import { asyncWrapper } from '@/utils/async.wrapper';
import { ResponseHelper } from '@/utils/response.helper';
import { AuthenticatedRequest } from '@/types';
import {
  AiChatRequestDto,
  AiConversationIdParamDto,
  ApplyAiPlanDto,
} from '@/validators/ai.validator';

export const chatWithAiAgent = asyncWrapper(
  async (req: Request, res: Response) => {
    const userId = (req as AuthenticatedRequest).user?.id;
    const dto = req.body as AiChatRequestDto;
    const result = await aiAgentService.chat(dto, userId);

    ResponseHelper.success(
      res,
      result,
      'AI travel response generated successfully',
      StatusCodes.OK
    );
  }
);

export const listAiConversations = asyncWrapper(
  async (req: Request, res: Response) => {
    const userId = (req as AuthenticatedRequest).user!.id;
    const conversations = await aiAgentService.listConversations(userId);
    ResponseHelper.success(
      res,
      conversations,
      'Conversations fetched successfully'
    );
  }
);

export const getAiConversation = asyncWrapper(
  async (req: Request, res: Response) => {
    const userId = (req as AuthenticatedRequest).user!.id;
    const { id } = req.params as unknown as AiConversationIdParamDto;
    const conversation = await aiAgentService.getConversation(id, userId);
    ResponseHelper.success(
      res,
      conversation,
      'Conversation fetched successfully'
    );
  }
);

export const applyAiPlanToTrip = asyncWrapper(
  async (req: Request, res: Response) => {
    const userId = (req as AuthenticatedRequest).user!.id;
    const { id } = req.params as unknown as AiConversationIdParamDto;
    const dto = req.body as ApplyAiPlanDto;
    const trip = await aiAgentService.applyPlanToTrip(id, userId, dto);
    ResponseHelper.created(res, trip, 'AI itinerary saved to trip successfully');
  }
);
