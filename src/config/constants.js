import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Evolution API Configuration
export const API_CONFIG = {
    INSTANCE_NAME: process.env.EVOAPI_INSTANCE_NAME || 'default',
    API_KEY: process.env.EVOAPI_API_KEY,
    BASE_URL: process.env.EVOAPI_BASE_URL || 'https://api.evolution.com',
    WEBSOCKET_URL: process.env.EVOAPI_WEBSOCKET_URL || 'wss://api.evolution.com'
};

// Redis Configuration
export const REDIS_CONFIG = {
    HOST: process.env.REDIS_HOST || 'localhost',
    PORT: parseInt(process.env.REDIS_PORT) || 6379,
    USERNAME: process.env.REDIS_USERNAME || null,
    PASSWORD: process.env.REDIS_PASSWORD || null,
    DB: parseInt(process.env.REDIS_DB) || 0,
    
    // Connection settings
    CONNECT_TIMEOUT: parseInt(process.env.REDIS_CONNECT_TIMEOUT) || 30000,
    COMMAND_TIMEOUT: parseInt(process.env.REDIS_COMMAND_TIMEOUT) || 10000,
    RETRY_DELAY_ON_FAILOVER: parseInt(process.env.REDIS_RETRY_DELAY) || 100,
    MAX_RETRIES_PER_REQUEST: parseInt(process.env.REDIS_MAX_RETRIES) || 5,
    
    // Message batching configuration
    BATCH_TIMEOUT: parseInt(process.env.MESSAGE_BATCH_TIMEOUT) || 3000, // 3 seconds
    MAX_BATCH_SIZE: parseInt(process.env.MAX_BATCH_SIZE) || 5, // Maximum messages per batch
    MESSAGE_EXPIRY: 300, // 5 minutes expiry for messages in Redis
};

// Message Types
export const MESSAGE_TYPES = {
    CONVERSATION: 'conversation',
    AUDIO: 'audioMessage',
    IMAGE: 'imageMessage',
    DOCUMENT: 'documentMessage',
    VIDEO: 'videoMessage',
    STICKER: 'stickerMessage',
    REACTION: 'reactionMessage',
    POLL: 'pollMessage'
};

// Message Defaults
export const MESSAGE_DEFAULTS = {
    DELAY: 2,
    LINK_PREVIEW: true,
    MENTIONS_EVERYONE: false
};

// AI Configuration
export const AI_CONFIG = {
    PROVIDER: process.env.AI_PROVIDER || 'openai',
    MODEL_NAME: process.env.AI_MODEL_NAME || 'gpt-4',
    MAX_TOKENS: parseInt(process.env.AI_MAX_TOKENS) || 1000,
    TEMPERATURE: parseFloat(process.env.AI_TEMPERATURE) || 0.7,
    
    // API Keys
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
    GOOGLE_AI_API_KEY: process.env.GOOGLE_AI_API_KEY,
    
    // Timeouts and limits
    REQUEST_TIMEOUT: parseInt(process.env.AI_REQUEST_TIMEOUT) || 30000,
    MAX_RETRIES: parseInt(process.env.AI_MAX_RETRIES) || 3
};

// Session Configuration
export const SESSION_CONFIG = {
    MAX_HISTORY_LENGTH: parseInt(process.env.MAX_CONVERSATION_HISTORY) || 20,
    SESSION_TIMEOUT: parseInt(process.env.SESSION_TIMEOUT) || 24 * 60 * 60 * 1000, // 24 hours
    CLEANUP_INTERVAL: parseInt(process.env.SESSION_CLEANUP_INTERVAL) || 60 * 60 * 1000 // 1 hour
};

// Admin Configuration
export const ADMIN_CONFIG = {
    NOTIFICATION_CONTACTS: process.env.ADMIN_PHONES ? process.env.ADMIN_PHONES.split(',') : [],
    ENABLE_NOTIFICATIONS: process.env.ENABLE_ADMIN_NOTIFICATIONS === 'true',
    BOT_OWNER_PHONE: process.env.BOT_OWNER_PHONE || null
};

// Error Messages
export const ERROR_MESSAGES = {
    GENERIC: 'Sorry, something went wrong. Please try again.',
    AI_ERROR: 'I encountered a technical issue. Please try again in a moment.',
    DEFAULT_GREETING: 'Hello! I\'m your WhatsApp assistant. How can I help you today?',
    MEDIA_DOWNLOAD_ERROR: 'I couldn\'t process your file. Please try sending it again.',
    AUDIO_PROCESSING_ERROR: 'I couldn\'t process your audio message. Please try again or send a text message.',
    IMAGE_PROCESSING_ERROR: 'I couldn\'t analyze your image. Please try sending it again or describe what you need.',
    HUMAN_MODE_ACTIVE: 'A human agent is handling your conversation. To resume automatic responses, type: /resume',
    HUMAN_MODE_ALREADY_DISABLED: 'Automatic responses are already active. I\'m here to help! 😊',
    UNAUTHORIZED_COMMAND: '❌ **Unauthorized Command**\\n\\nThis command is only available to administrators.',
    UNSUPPORTED_MESSAGE_TYPE: 'Sorry, I can\'t process this type of message. Please send text, images, audio, or documents.'
};

// Application Settings
export const APP_CONFIG = {
    PORT: parseInt(process.env.PORT) || 3000,
    NODE_ENV: process.env.NODE_ENV || 'development',
    LOG_LEVEL: process.env.LOG_LEVEL || 'info',
    ENABLE_CORS: process.env.ENABLE_CORS !== 'false',
    RATE_LIMIT_WINDOW: parseInt(process.env.RATE_LIMIT_WINDOW) || 60000, // 1 minute
    RATE_LIMIT_MAX_REQUESTS: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100
};

// Validation
function validateConfig() {
    const required = [
        'EVOAPI_API_KEY',
        'EVOAPI_INSTANCE_NAME'
    ];
    
    const missing = required.filter(key => !process.env[key]);
    
    if (missing.length > 0) {
        throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }
    
    // Warn if no AI API key is configured
    const hasAIKey = process.env.OPENAI_API_KEY || 
                     process.env.ANTHROPIC_API_KEY || 
                     process.env.GOOGLE_AI_API_KEY;
    
    if (!hasAIKey && process.env.NODE_ENV !== 'test') {
        console.warn('⚠️  Warning: No AI API key configured. AI functionality will be limited.');
    }
}

// Validate configuration on import
if (process.env.NODE_ENV !== 'test') {
    validateConfig();
}
