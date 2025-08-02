import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { io as ioClient } from 'socket.io-client';
import { config } from 'dotenv';

// Core Framework Imports
import { WhatsAppService } from './core/services/whatsapp.service.js';
import { SessionService } from './core/services/session.service.js';
import { MessageHandlerService } from './core/services/message-handler.service.js';
import { MessageBatchProcessor } from './core/services/message-batch-processor.service.js';
import { RedisService } from './core/services/redis.service.js';
import { StateManager } from './core/services/state-manager.service.js';
import { Logger } from './core/utils/logger.js';
import { API_CONFIG } from './config/constants.js';

// Business Logic Imports
import { AIService } from './business/ai/ai.service.js';
import { ToolsService } from './business/tools/tools.service.js';
import { PromptsService } from './business/prompts/prompts.service.js';

// Load environment variables
config();

class WhatsAppBotApplication {
    constructor() {
        this.logger = new Logger('WhatsAppBotApplication');
        this.app = express();
        this.httpServer = createServer(this.app);
        this.io = new Server(this.httpServer, {
            cors: {
                origin: "*",
                methods: ["GET", "POST"]
            },
            transports: ['websocket', 'polling'],
            pingTimeout: 60000,
            pingInterval: 25000
        });
        
        this.services = {};
        this.evolutionSocket = null;
    }

    async initialize() {
        try {
            this.logger.info('🚀 Initializing WhatsApp Bot Application...');
            
            // Initialize core services
            await this.initializeServices();
            
            // Setup Express routes
            this.setupRoutes();
            
            // Initialize WebSocket connection
            await this.initializeWebSocket();
            
            // Setup graceful shutdown
            this.setupGracefulShutdown();
            
            this.logger.info('✅ WhatsApp Bot Application initialized successfully');
        } catch (error) {
            this.logger.error('❌ Failed to initialize application:', error);
            process.exit(1);
        }
    }

    async initializeServices() {
        this.logger.info('🔧 Initializing core services...');
        
        // Initialize services in dependency order
        this.services.stateManager = new StateManager();
        this.services.redisService = new RedisService();
        this.services.sessionService = new SessionService();
        this.services.whatsAppService = new WhatsAppService();
        
        // Initialize business logic services
        this.services.promptsService = new PromptsService();
        this.services.toolsService = new ToolsService();
        this.services.aiService = new AIService();
        
        // Initialize business services
        await this.services.promptsService.initialize();
        await this.services.toolsService.initialize();
        await this.services.aiService.initialize();
        
        // Initialize processing services
        this.services.messageHandler = new MessageHandlerService(
            this.services.sessionService,
            this.services.whatsAppService,
            this.services.aiService
        );
        
        this.services.messageBatchProcessor = new MessageBatchProcessor(
            this.services.sessionService,
            this.services.whatsAppService,
            this.services.aiService
        );
        
        // Initialize Redis connection
        await this.services.redisService.initialize();
        
        this.logger.info('✅ Core services initialized');
    }

    setupRoutes() {
        this.logger.info('🌐 Setting up Express routes...');
        
        // Middleware
        this.app.use(express.json());
        
        // Health check endpoint
        this.app.get('/', (req, res) => {
            res.json({
                status: 'running',
                timestamp: new Date().toISOString(),
                websocket_connected: this.evolutionSocket?.connected || false,
                version: process.env.npm_package_version || '1.0.0'
            });
        });

        // Detailed health check
        this.app.get('/health', async (req, res) => {
            try {
                const redisHealth = await this.services.redisService.healthCheck();
                
                res.json({
                    status: 'healthy',
                    timestamp: new Date().toISOString(),
                    uptime: process.uptime(),
                    memory: process.memoryUsage(),
                    websocket_status: this.evolutionSocket?.connected ? 'connected' : 'disconnected',
                    redis: redisHealth,
                    services: {
                        session: 'healthy',
                        whatsapp: 'healthy',
                        messageHandler: 'healthy',
                        batchProcessor: 'healthy'
                    }
                });
            } catch (error) {
                res.status(503).json({
                    status: 'unhealthy',
                    error: error.message,
                    timestamp: new Date().toISOString()
                });
            }
        });

        // Redis monitoring endpoints
        this.app.get('/redis/stats', async (req, res) => {
            try {
                const stats = await this.services.redisService.getStats();
                res.json(stats);
            } catch (error) {
                res.status(500).json({ error: error.message });
            }
        });

        // Webhook endpoint for Evolution API (if needed)
        this.app.post('/webhook', (req, res) => {
            try {
                this.logger.info('📨 Webhook received:', req.body);
                res.status(200).json({ status: 'ok', received: true });
            } catch (error) {
                this.logger.error('❌ Webhook error:', error);
                res.status(500).json({ status: 'error', message: error.message });
            }
        });
    }

    async initializeWebSocket() {
        this.logger.info('🔌 Initializing WebSocket connection...');
        
        this.evolutionSocket = ioClient(API_CONFIG.WEBSOCKET_URL, {
            transports: ['websocket', 'polling'],
            timeout: 20000,
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            maxReconnectionAttempts: 5,
            forceNew: true
        });

        // Connection events
        this.evolutionSocket.on('connect', () => {
            this.logger.info('✅ Connected to Evolution API WebSocket');
        });

        this.evolutionSocket.on('disconnect', (reason) => {
            this.logger.warn('❌ Disconnected from Evolution API:', reason);
        });

        this.evolutionSocket.on('reconnect', (attemptNumber) => {
            this.logger.info('🔄 Reconnected to Evolution API after', attemptNumber, 'attempts');
        });

        this.evolutionSocket.on('reconnect_error', (error) => {
            this.logger.error('❌ Reconnection error:', error.message);
        });

        // Message handling
        this.evolutionSocket.on("messages.upsert", (eventData) => {
            this.handleIncomingMessage(eventData);
        });

        // Forward other events to connected clients
        const eventsToForward = ["messages.update", "contacts.update", "connection.update"];
        eventsToForward.forEach(eventName => {
            this.evolutionSocket.on(eventName, (data) => {
                this.io.emit(eventName, data);
            });
        });
    }

    async handleIncomingMessage(eventData) {
        try {
            this.logger.debug('📨 Message received from Evolution API');
            
            const { data } = eventData;
            
            // Process each message in the data array
            if (Array.isArray(data)) {
                for (const messageData of data) {
                    await this.processMessageWithBatching(messageData);
                }
            } else {
                await this.processMessageWithBatching(data);
            }
            
            // Forward to connected clients
            this.io.emit("messages.upsert", eventData);
        } catch (error) {
            this.logger.error('❌ Error handling incoming message:', error);
        }
    }

    async processMessageWithBatching(messageData) {
        try {
            const userId = messageData.key?.remoteJid;
            
            if (!userId) {
                this.logger.warn('No userId found in message data, skipping batching');
                return;
            }

            // Skip group messages and messages from bot
            if (userId.includes("@g.us") || messageData.key?.fromMe) {
                this.logger.debug(`Processing immediate message for ${userId} (group or fromMe)`);
                await this.services.messageHandler.handleMessage(messageData);
                return;
            }

            this.logger.debug(`🔄 Adding message to batch for user ${userId}`);

            // Add message to Redis batch with processing callback
            await this.services.redisService.addMessageToBatch(
                userId,
                messageData,
                async (batchedMessages) => {
                    this.logger.info(`🚀 Processing batch of ${batchedMessages.length} messages for ${userId}`);
                    await this.services.messageBatchProcessor.processBatch(batchedMessages);
                }
            );

        } catch (error) {
            this.logger.error('❌ Error in message batching:', error);
            
            // Fallback to immediate processing
            try {
                await this.services.messageHandler.handleMessage(messageData);
            } catch (fallbackError) {
                this.logger.error('❌ Fallback message processing failed:', fallbackError);
            }
        }
    }

    setupGracefulShutdown() {
        const signals = ['SIGTERM', 'SIGINT', 'SIGUSR2'];
        
        signals.forEach(signal => {
            process.on(signal, async () => {
                this.logger.info(`📤 ${signal} received, shutting down gracefully...`);
                
                try {
                    // Close WebSocket connection
                    if (this.evolutionSocket) {
                        this.evolutionSocket.disconnect();
                    }
                    
                    // Close Redis connection
                    await this.services.redisService.disconnect();
                    
                    // Close HTTP server
                    this.httpServer.close(() => {
                        this.logger.info('✅ Application shut down gracefully');
                        process.exit(0);
                    });
                } catch (error) {
                    this.logger.error('❌ Error during shutdown:', error);
                    process.exit(1);
                }
            });
        });
    }

    async start() {
        const PORT = process.env.PORT || 3000;
        
        this.httpServer.listen(PORT, () => {
            this.logger.info(`🚀 WhatsApp Bot Server running on port ${PORT}`);
            this.logger.info(`🌐 Health check: http://localhost:${PORT}/health`);
        });
    }
}

// Application entry point
async function main() {
    try {
        const app = new WhatsAppBotApplication();
        await app.initialize();
        await app.start();
    } catch (error) {
        console.error('❌ Fatal error starting application:', error);
        process.exit(1);
    }
}

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
    console.error('❌ Uncaught Exception:', error);
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
    process.exit(1);
});

// Start the application
main();
