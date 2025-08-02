import Redis from 'ioredis';
import { Logger } from '../utils/logger.js';
import { REDIS_CONFIG } from '../../config/constants.js';

/**
 * Redis Service - Handles message batching and caching
 * This is part of the core framework - modify with caution
 */
export class RedisService {
    constructor() {
        this.logger = new Logger('RedisService');
        this.redis = null;
        this.isConnected = false;
        this.batchTimers = new Map();
        this.config = REDIS_CONFIG;
        
        this.logger.info('Redis Service initialized');
    }

    /**
     * Initialize Redis connection
     */
    async initialize() {
        try {
            this.redis = new Redis({
                host: this.config.HOST,
                port: this.config.PORT,
                username: this.config.USERNAME,
                password: this.config.PASSWORD,
                db: this.config.DB,
                connectTimeout: this.config.CONNECT_TIMEOUT,
                commandTimeout: this.config.COMMAND_TIMEOUT,
                retryDelayOnFailover: this.config.RETRY_DELAY_ON_FAILOVER,
                maxRetriesPerRequest: this.config.MAX_RETRIES_PER_REQUEST,
                lazyConnect: true,
                keepAlive: 30000,
                maxLoadingTimeout: 5000
            });

            // Connection event handlers
            this.redis.on('connect', () => {
                this.isConnected = true;
                this.logger.info('✅ Redis connected successfully');
            });

            this.redis.on('ready', () => {
                this.logger.info('✅ Redis ready for commands');
            });

            this.redis.on('error', (error) => {
                this.isConnected = false;
                this.logger.error('❌ Redis connection error:', error);
            });

            this.redis.on('close', () => {
                this.isConnected = false;
                this.logger.warn('⚠️ Redis connection closed');
            });

            this.redis.on('reconnecting', (ms) => {
                this.logger.info(`🔄 Redis reconnecting in ${ms}ms`);
            });

            // Connect to Redis
            await this.redis.connect();
            
            // Test connection
            await this.redis.ping();
            
            this.logger.info('✅ Redis Service initialized successfully');
        } catch (error) {
            this.logger.error('❌ Failed to initialize Redis:', error);
            throw error;
        }
    }

    /**
     * Add message to batch for processing
     * @param {string} userId - User ID
     * @param {Object} messageData - Message data
     * @param {Function} processBatchCallback - Callback to process batch
     */
    async addMessageToBatch(userId, messageData, processBatchCallback) {
        try {
            const batchKey = `batch:${userId}`;
            const startTime = Date.now();

            // Add message to batch
            await this.redis.lpush(batchKey, JSON.stringify(messageData));
            await this.redis.expire(batchKey, this.config.MESSAGE_EXPIRY);

            const duration = Date.now() - startTime;
            this.logger.logRedisOperation('LPUSH', batchKey, duration);

            // Get current batch size
            const batchSize = await this.redis.llen(batchKey);

            // Check if we should process the batch immediately
            if (batchSize >= this.config.MAX_BATCH_SIZE) {
                this.logger.debug(`Batch size limit reached for ${userId}, processing immediately`);
                await this.processBatch(userId, processBatchCallback);
                return;
            }

            // Set or reset timer for batch processing
            this.setBatchTimer(userId, processBatchCallback);

        } catch (error) {
            this.logger.error('Error adding message to batch:', error, { userId });
            throw error;
        }
    }

    /**
     * Set batch processing timer
     * @param {string} userId - User ID
     * @param {Function} processBatchCallback - Callback to process batch
     */
    setBatchTimer(userId, processBatchCallback) {
        // Clear existing timer if any
        if (this.batchTimers.has(userId)) {
            clearTimeout(this.batchTimers.get(userId));
        }

        // Set new timer
        const timer = setTimeout(async () => {
            try {
                await this.processBatch(userId, processBatchCallback);
            } catch (error) {
                this.logger.error('Error in batch timer processing:', error, { userId });
            }
        }, this.config.BATCH_TIMEOUT);

        this.batchTimers.set(userId, timer);
        this.logger.debug(`Batch timer set for ${userId}`, { timeout: this.config.BATCH_TIMEOUT });
    }

    /**
     * Process batch for a user
     * @param {string} userId - User ID
     * @param {Function} processBatchCallback - Callback to process batch
     */
    async processBatch(userId, processBatchCallback) {
        try {
            const batchKey = `batch:${userId}`;
            const startTime = Date.now();

            // Clear timer
            if (this.batchTimers.has(userId)) {
                clearTimeout(this.batchTimers.get(userId));
                this.batchTimers.delete(userId);
            }

            // Get all messages from batch
            const messageStrings = await this.redis.lrange(batchKey, 0, -1);
            
            if (messageStrings.length === 0) {
                this.logger.debug(`No messages in batch for ${userId}`);
                return;
            }

            // Parse messages (reverse to maintain chronological order)
            const messages = messageStrings.reverse().map(msgStr => {
                try {
                    return JSON.parse(msgStr);
                } catch (parseError) {
                    this.logger.error('Error parsing message from batch:', parseError, { userId, messageStr: msgStr });
                    return null;
                }
            }).filter(msg => msg !== null);

            // Clear the batch
            await this.redis.del(batchKey);

            const duration = Date.now() - startTime;
            this.logger.logRedisOperation('BATCH_PROCESS', batchKey, duration, true, { 
                messageCount: messages.length 
            });

            // Process the batch using the callback
            if (messages.length > 0) {
                await processBatchCallback(messages);
            }

        } catch (error) {
            this.logger.error('Error processing batch:', error, { userId });
            throw error;
        }
    }

    /**
     * Get current batch size for a user
     * @param {string} userId - User ID
     * @returns {Promise<number>} Batch size
     */
    async getBatchSize(userId) {
        try {
            const batchKey = `batch:${userId}`;
            const size = await this.redis.llen(batchKey);
            return size;
        } catch (error) {
            this.logger.error('Error getting batch size:', error, { userId });
            return 0;
        }
    }

    /**
     * Clear batch for a user
     * @param {string} userId - User ID
     * @returns {Promise<boolean>} Success status
     */
    async clearUserBatch(userId) {
        try {
            const batchKey = `batch:${userId}`;
            const startTime = Date.now();

            // Clear timer
            if (this.batchTimers.has(userId)) {
                clearTimeout(this.batchTimers.get(userId));
                this.batchTimers.delete(userId);
            }

            // Delete batch
            const result = await this.redis.del(batchKey);
            
            const duration = Date.now() - startTime;
            this.logger.logRedisOperation('DEL', batchKey, duration);

            return result > 0;
        } catch (error) {
            this.logger.error('Error clearing user batch:', error, { userId });
            return false;
        }
    }

    /**
     * Set a value in Redis with expiration
     * @param {string} key - Redis key
     * @param {*} value - Value to store
     * @param {number} expireSeconds - Expiration in seconds
     * @returns {Promise<boolean>} Success status
     */
    async set(key, value, expireSeconds = 3600) {
        try {
            const startTime = Date.now();
            const stringValue = typeof value === 'string' ? value : JSON.stringify(value);
            
            await this.redis.setex(key, expireSeconds, stringValue);
            
            const duration = Date.now() - startTime;
            this.logger.logRedisOperation('SETEX', key, duration);
            
            return true;
        } catch (error) {
            this.logger.logRedisOperation('SETEX', key, 0, false, { error: error.message });
            throw error;
        }
    }

    /**
     * Get a value from Redis
     * @param {string} key - Redis key
     * @param {boolean} parseJson - Whether to parse as JSON
     * @returns {Promise<*>} Retrieved value
     */
    async get(key, parseJson = true) {
        try {
            const startTime = Date.now();
            const value = await this.redis.get(key);
            
            const duration = Date.now() - startTime;
            this.logger.logRedisOperation('GET', key, duration);
            
            if (value === null) {
                return null;
            }
            
            if (parseJson) {
                try {
                    return JSON.parse(value);
                } catch (parseError) {
                    return value;
                }
            }
            
            return value;
        } catch (error) {
            this.logger.logRedisOperation('GET', key, 0, false, { error: error.message });
            throw error;
        }
    }

    /**
     * Delete a key from Redis
     * @param {string} key - Redis key
     * @returns {Promise<boolean>} Success status
     */
    async delete(key) {
        try {
            const startTime = Date.now();
            const result = await this.redis.del(key);
            
            const duration = Date.now() - startTime;
            this.logger.logRedisOperation('DEL', key, duration);
            
            return result > 0;
        } catch (error) {
            this.logger.logRedisOperation('DEL', key, 0, false, { error: error.message });
            throw error;
        }
    }

    /**
     * Get Redis statistics
     * @returns {Promise<Object>} Redis statistics
     */
    async getStats() {
        try {
            const info = await this.redis.info('memory');
            const dbSize = await this.redis.dbsize();
            
            return {
                connected: this.isConnected,
                dbSize,
                memoryInfo: this.parseRedisInfo(info),
                batchTimersActive: this.batchTimers.size,
                config: {
                    host: this.config.HOST,
                    port: this.config.PORT,
                    db: this.config.DB
                }
            };
        } catch (error) {
            this.logger.error('Error getting Redis stats:', error);
            return {
                connected: false,
                error: error.message
            };
        }
    }

    /**
     * Parse Redis INFO command output
     * @param {string} info - Redis INFO output
     * @returns {Object} Parsed info
     */
    parseRedisInfo(info) {
        const lines = info.split('\r\n');
        const result = {};
        
        for (const line of lines) {
            if (line && !line.startsWith('#')) {
                const [key, value] = line.split(':');
                if (key && value) {
                    result[key] = isNaN(value) ? value : Number(value);
                }
            }
        }
        
        return result;
    }

    /**
     * Health check for Redis service
     * @returns {Promise<Object>} Health status
     */
    async healthCheck() {
        try {
            const startTime = Date.now();
            await this.redis.ping();
            const responseTime = Date.now() - startTime;
            
            return {
                status: 'healthy',
                connected: this.isConnected,
                responseTime,
                host: this.config.HOST,
                port: this.config.PORT
            };
        } catch (error) {
            return {
                status: 'unhealthy',
                connected: false,
                error: error.message,
                host: this.config.HOST,
                port: this.config.PORT
            };
        }
    }

    /**
     * Disconnect from Redis
     */
    async disconnect() {
        try {
            // Clear all batch timers
            for (const timer of this.batchTimers.values()) {
                clearTimeout(timer);
            }
            this.batchTimers.clear();

            if (this.redis) {
                await this.redis.quit();
                this.isConnected = false;
                this.logger.info('✅ Redis disconnected gracefully');
            }
        } catch (error) {
            this.logger.error('Error disconnecting from Redis:', error);
        }
    }
}
