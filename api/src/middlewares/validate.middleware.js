import { StatusCodes } from 'http-status-codes';

export const validate = (schema, source = 'body') => (req, res, next) => {
  const { error, value } = schema.validate(req[source], {
    abortEarly: false,
    stripUnknown: true,
    convert: true,
  });

  if (error) {
    return res.status(StatusCodes.BAD_REQUEST).json({
      success: false,
      message: error.details.map((d) => d.message).join(', '),
    });
  }

  if (source === 'query') {
    req.validatedQuery = value;
  } else {
    req[source] = value;
  }
  return next();
};
