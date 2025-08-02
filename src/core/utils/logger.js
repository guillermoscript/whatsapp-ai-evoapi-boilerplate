import winston from 'winston';
import chalk from 'chalk';
import { APP_CONFIG } from '../../config/constants.js';

class Logger {
    constructor(context = 'App') {
        this.context = context;
        this.logger = winston.createLogger({
            level: APP_CONFIG.LOG_LEVEL,
            format: winston.format.combine(
                winston.format.timestamp(),
                winston.format.errors({ stack: true }),
                winston.format.json()
            ),
            defaultMeta: { service: 'whatsapp-bot', context },
            transports: [
                // File transports
                new winston.transports.File({ 
                    filename: 'logs/error.log', 
                    level: 'error',
                    maxsize: 5242880, // 5MB
                    maxFiles: 5
                }),
                new winston.transports.File({ 
                    filename: 'logs/combined.log',
                    maxsize: 5242880, // 5MB
                    maxFiles: 5
                })
            ],
        });

        // Add console transport for development
        if (APP_CONFIG.NODE_ENV !== 'production') {
            this.logger.add(new winston.transports.Console({
                format: winston.format.combine(
                    winston.format.colorize(),
                    winston.format.simple(),
                    winston.format.printf(({ level, message, timestamp, context, ...meta }) => {
                        const ctx = context || this.context;
                        const metaStr = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
                        return `${chalk.gray(timestamp)} ${level} ${chalk.blue(`[${ctx}]`)} ${message} ${metaStr}`;
                    })
                )
            }));
        }
    }

    info(message, meta = {}) {
        this.logger.info(message, { context: this.context, ...meta });
    }

    error(message, error = null, meta = {}) {
        const errorMeta = error ? {
            error: {
                message: error.message,
                stack: error.stack,
                name: error.name
            }
        } : {};
        
        this.logger.error(message, { 
            context: this.context, 
            ...errorMeta, 
            ...meta 
        });
    }

    warn(message, meta = {}) {
        this.logger.warn(message, { context: this.context, ...meta });
    }

    debug(message, meta = {}) {
        this.logger.debug(message, { context: this.context, ...meta });
    }

    verbose(message, meta = {}) {
        this.logger.verbose(message, { context: this.context, ...meta });
    }

    // Static method for quick logging without instantiation
    static create(context) {
        return new Logger(context);
    }

    // Utility methods for common scenarios
    logApiCall(method, url, status, duration, meta = {}) {
        this.info(`API ${method} ${url} - ${status} (${duration}ms)`, {
            type: 'api_call',
            method,
            url,
            status,
            duration,
            ...meta
        });
    }

    logMessageProcessing(userId, messageType, processingTime, success = true, meta = {}) {
        const level = success ? 'info' : 'error';
        this.logger[level](`Message processed: ${messageType} from ${userId} (${processingTime}ms)`, {
            type: 'message_processing',
            userId,
            messageType,
            processingTime,
            success,
            context: this.context,
            ...meta
        });
    }

    logBatchProcessing(userId, batchSize, processingTime, strategy, meta = {}) {
        this.info(`Batch processed: ${batchSize} messages from ${userId} using ${strategy} (${processingTime}ms)`, {
            type: 'batch_processing',
            userId,
            batchSize,
            processingTime,
            strategy,
            ...meta
        });
    }

    logHumanHandover(userId, reason, meta = {}) {
        this.info(`Human handover activated for ${userId}: ${reason}`, {
            type: 'human_handover',
            userId,
            reason,
            ...meta
        });
    }

    logRedisOperation(operation, key, duration, success = true, meta = {}) {
        const level = success ? 'debug' : 'error';
        this.logger[level](`Redis ${operation}: ${key} (${duration}ms)`, {
            type: 'redis_operation',
            operation,
            key,
            duration,
            success,
            context: this.context,
            ...meta
        });
    }

    logWebSocketEvent(event, data, meta = {}) {
        this.debug(`WebSocket event: ${event}`, {
            type: 'websocket_event',
            event,
            dataSize: JSON.stringify(data).length,
            ...meta
        });
    }
}

// Create logs directory if it doesn't exist
import { existsSync, mkdirSync } from 'fs';
if (!existsSync('logs')) {
    mkdirSync('logs');
}

export { Logger };
