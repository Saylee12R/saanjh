import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { budgetService } from '@/services/budget.service';
import { asyncWrapper } from '@/utils/async.wrapper';
import { ResponseHelper } from '@/utils/response.helper';
import { EstimateBudgetDto } from '@/validators/budget.validator';

export const estimateBudget = asyncWrapper(async (req: Request, res: Response) => {
  const dto = req.body as EstimateBudgetDto;
  const estimate = await budgetService.estimate(dto);

  ResponseHelper.success(
    res,
    estimate,
    'Budget estimate calculated successfully',
    StatusCodes.OK
  );
});
