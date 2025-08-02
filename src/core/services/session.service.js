import { Logger } from '../utils/logger.js';
import { SESSION_CONFIG } from '../../config/constants.js';

/**
 * Session Service - Manages user sessions, conversation history, and human handover
 * This is part of the core framework - modify with caution
 */
export class SessionService {
    constructor() {
        this.logger = new Logger('SessionService');
        this.userSessions = new Map();
        this.maxHistoryLength = SESSION_CONFIG.MAX_HISTORY_LENGTH;
        this.sessionTimeout = SESSION_CONFIG.SESSION_TIMEOUT;
        this.cleanupInterval = SESSION_CONFIG.CLEANUP_INTERVAL;
        
        // Setup session cleanup
        this.setupSessionCleanup();
        
        this.logger.info('Session Service initialized', {
            maxHistoryLength: this.maxHistoryLength,
            sessionTimeout: this.sessionTimeout
        });
    }

    /**
     * Get or create user session
     * @param {string} userId - User ID
     * @returns {Object} User session
     */
    getUserSession(userId) {
        if (!this.userSessions.has(userId)) {
            this.logger.debug(`Creating new session for user: ${userId}`);
            this.userSessions.set(userId, {
                userId,
                conversationHistory: [],
                humanModeEnabled: false,
                humanModeReason: null,
                humanModeStartTime: null,
                metadata: {},
                lastActivity: Date.now(),
                createdAt: Date.now()
            });
        }
        
        const session = this.userSessions.get(userId);
        session.lastActivity = Date.now();
        return session;
    }

    /**
     * Add message to conversation history
     * @param {string} userId - User ID
     * @param {string} role - Message role (user, assistant, system)
     * @param {string} content - Message content
     * @returns {Array} Updated conversation history
     */
    addMessageToHistory(userId, role, content) {
        if (!content || typeof content !== 'string') {
            this.logger.warn(`Attempted to add empty/invalid message content for ${userId}`);
            return this.getConversationHistory(userId);
        }

        const session = this.getUserSession(userId);
        const message = {
            role,
            content,
            timestamp: Date.now()
        };

        this.logger.debug(`Adding ${role} message for ${userId}`, {
            contentLength: content.length,
            historyLength: session.conversationHistory.length
        });

        session.conversationHistory.push(message);
        
        // Trim history if it exceeds max length
        if (session.conversationHistory.length > this.maxHistoryLength) {
            const removed = session.conversationHistory.length - this.maxHistoryLength;
            session.conversationHistory = session.conversationHistory.slice(-this.maxHistoryLength);
            this.logger.debug(`Trimmed conversation history for ${userId}`, { removedMessages: removed });
        }

        return session.conversationHistory;
    }

    /**
     * Get conversation history for a user
     * @param {string} userId - User ID
     * @returns {Array} Conversation history
     */
    getConversationHistory(userId) {
        return this.getUserSession(userId).conversationHistory;
    }

    /**
     * Clear conversation history for a user
     * @param {string} userId - User ID
     * @returns {boolean} Success status
     */
    clearConversationHistory(userId) {
        if (!userId || !this.userSessions.has(userId)) {
            return false;
        }
        
        const session = this.getUserSession(userId);
        const previousLength = session.conversationHistory.length;
        session.conversationHistory = [];
        
        this.logger.info(`Cleared conversation history for user: ${userId}`, {
            previousLength
        });
        
        return true;
    }

    /**
     * Check if human mode is enabled for a user
     * @param {string} userId - User ID
     * @returns {boolean} Human mode status
     */
    isHumanModeEnabled(userId) {
        return this.userSessions.has(userId) && this.getUserSession(userId).humanModeEnabled === true;
    }

    /**
     * Enable human mode for a user
     * @param {string} userId - User ID
     * @param {string} reason - Reason for enabling human mode
     * @returns {boolean} Success status
     */
    enableHumanMode(userId, reason = 'N/A') {
        if (!userId) {
            return false;
        }

        const session = this.getUserSession(userId);
        
        if (session.humanModeEnabled) {
            this.logger.warn(`Human mode already enabled for ${userId}`);
            return true;
        }

        session.humanModeEnabled = true;
        session.humanModeReason = reason;
        session.humanModeStartTime = Date.now();

        this.logger.logHumanHandover(userId, reason);
        
        return true;
    }

    /**
     * Disable human mode for a user
     * @param {string} userId - User ID
     * @returns {boolean} Success status
     */
    disableHumanMode(userId) {
        if (!userId || !this.userSessions.has(userId)) {
            return false;
        }

        const session = this.getUserSession(userId);
        
        if (!session.humanModeEnabled) {
            this.logger.warn(`Human mode already disabled for ${userId}`);
            return false;
        }

        const duration = Date.now() - session.humanModeStartTime;
        
        session.humanModeEnabled = false;
        session.humanModeReason = null;
        session.humanModeStartTime = null;

        this.logger.info(`Human mode disabled for user: ${userId}`, {
            duration: Math.round(duration / 1000) + 's'
        });
        
        return true;
    }

    /**
     * Get human mode details for a user
     * @param {string} userId - User ID
     * @returns {Object|null} Human mode details
     */
    getHumanModeDetails(userId) {
        if (!this.userSessions.has(userId)) {
            return null;
        }
        
        const session = this.getUserSession(userId);
        
        if (!session.humanModeEnabled) {
            return null;
        }
        
        const duration = Date.now() - session.humanModeStartTime;
        const minutes = Math.floor(duration / (1000 * 60));
        
        return {
            enabled: true,
            reason: session.humanModeReason,
            startTime: session.humanModeStartTime,
            duration: duration,
            durationMinutes: minutes
        };
    }

    /**
     * Add a system message to conversation history
     * @param {string} userId - User ID
     * @param {string} content - System message content
     */
    addSystemMessage(userId, content) {
        const session = this.getUserSession(userId);
        const systemMessage = {
            role: 'system',
            content: `[SYSTEM]: ${content}`,
            timestamp: Date.now()
        };

        session.conversationHistory.push(systemMessage);
        
        // Trim if necessary
        if (session.conversationHistory.length > this.maxHistoryLength) {
            session.conversationHistory = session.conversationHistory.slice(-this.maxHistoryLength);
        }

        this.logger.debug(`Added system message for ${userId}`, { content });
    }

    /**
     * Set user metadata
     * @param {string} userId - User ID
     * @param {string} key - Metadata key
     * @param {*} value - Metadata value
     */
    setUserMetadata(userId, key, value) {
        const session = this.getUserSession(userId);
        session.metadata[key] = value;
        this.logger.debug(`Set metadata for ${userId}`, { key, value });
    }

    /**
     * Get user metadata
     * @param {string} userId - User ID
     * @param {string} key - Metadata key
     * @returns {*} Metadata value
     */
    getUserMetadata(userId, key) {
        const session = this.getUserSession(userId);
        return session.metadata[key];
    }

    /**
     * Get all active sessions count
     * @returns {number} Active sessions count
     */
    getActiveSessionsCount() {
        return this.userSessions.size;
    }

    /**
     * Get session statistics
     * @returns {Object} Session statistics
     */
    getSessionStats() {
        const now = Date.now();
        const stats = {
            totalSessions: this.userSessions.size,
            humanModeSessions: 0,
            activeSessions: 0,
            inactiveSessions: 0,
            averageHistoryLength: 0,
            oldestSession: null,
            newestSession: null
        };

        let totalHistoryLength = 0;
        let oldestTime = now;
        let newestTime = 0;

        for (const [userId, session] of this.userSessions.entries()) {
            if (session.humanModeEnabled) {
                stats.humanModeSessions++;
            }

            const inactiveTime = now - session.lastActivity;
            if (inactiveTime < this.sessionTimeout) {
                stats.activeSessions++;
            } else {
                stats.inactiveSessions++;
            }

            totalHistoryLength += session.conversationHistory.length;

            if (session.createdAt < oldestTime) {
                oldestTime = session.createdAt;
                stats.oldestSession = { userId, createdAt: session.createdAt };
            }

            if (session.createdAt > newestTime) {
                newestTime = session.createdAt;
                stats.newestSession = { userId, createdAt: session.createdAt };
            }
        }

        stats.averageHistoryLength = stats.totalSessions > 0 
            ? Math.round(totalHistoryLength / stats.totalSessions) 
            : 0;

        return stats;
    }

    /**
     * Clean up inactive sessions
     */
    cleanupInactiveSessions() {
        const now = Date.now();
        let cleanedCount = 0;

        for (const [userId, session] of this.userSessions.entries()) {
            const inactiveTime = now - session.lastActivity;
            
            if (inactiveTime > this.sessionTimeout) {
                this.userSessions.delete(userId);
                cleanedCount++;
                this.logger.debug(`Cleaned up inactive session for ${userId}`, {
                    inactiveTime: Math.round(inactiveTime / 1000) + 's'
                });
            }
        }

        if (cleanedCount > 0) {
            this.logger.info(`Session cleanup completed`, {
                cleanedSessions: cleanedCount,
                remainingSessions: this.userSessions.size
            });
        }

        return cleanedCount;
    }

    /**
     * Setup periodic session cleanup
     */
    setupSessionCleanup() {
        setInterval(() => {
            this.cleanupInactiveSessions();
        }, this.cleanupInterval);

        this.logger.debug('Session cleanup scheduled', {
            interval: Math.round(this.cleanupInterval / 1000) + 's'
        });
    }

    /**
     * Health check for session service
     * @returns {Object} Health status
     */
    healthCheck() {
        const stats = this.getSessionStats();
        
        return {
            status: 'healthy',
            sessionStats: stats,
            memoryUsage: process.memoryUsage(),
            uptime: process.uptime()
        };
    }
}
