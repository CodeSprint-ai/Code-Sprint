import {
    ExceptionFilter,
    Catch,
    ArgumentsHost,
    HttpException,
    HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { ResponseWrapper } from '../dtos/ResponseWrapper';
import { AppLogger } from '../services/logger.service';


@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
    constructor(private readonly logger: AppLogger) { }


    catch(exception: any, host: ArgumentsHost) {
        const ctx = host.switchToHttp();
        const response = ctx.getResponse<Response>();
        const request = ctx.getRequest();

        const status =
            exception instanceof HttpException
                ? exception.getStatus()
                : HttpStatus.INTERNAL_SERVER_ERROR;

        const devMessage = status < 500 && exception instanceof HttpException
            ? exception.message
            : undefined;

        const message =
            status < 500 && exception instanceof HttpException
                ? exception.getResponse()['message'] || 'Something went wrong'
                : 'Something went wrong';

        const error = status < 500 && exception instanceof HttpException
            ? exception.getResponse()
            : null;

        this.logger.error(
            `Exception thrown: ${exception}`,
            exception instanceof Error ? exception.stack : '',
            request.path,
        );

        response.status(status).json(
            ResponseWrapper.builder()
                .isSuccess(false)
                .httpStatusCode(status)
                .message(typeof message === 'string' ? message : message[0])
                .devMessage(devMessage)
                .error(error)
                .build(),
        );
    }
}
