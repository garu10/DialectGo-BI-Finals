import { StatusCodes } from 'http-status-codes';
import AppError from '../utils/AppError.js';
// import * as ExampleService from '../services/example.service.js';

export const getResource = async (req, res, next) => {
  try {
    // 1. Extraction & Validation
    const { id } = req.params;
    if (!id) {
      throw new AppError('ID is required', StatusCodes.BAD_REQUEST);
    }

    // 2. Delegation
    // const data = await ExampleService.getResourceById(id);
    const data = { id, name: 'Sample' }; // Mock

    // 3. Response Handling
    res.status(StatusCodes.OK).json({ success: true, data });
  } catch (err) {
    // 4. Error Forwarding
    next(err);
  }
};
