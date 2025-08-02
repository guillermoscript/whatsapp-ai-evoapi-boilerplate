import { Logger } from './logger.js';
import { API_CONFIG, MESSAGE_DEFAULTS } from '../../config/constants.js';

/**
 * WhatsApp Utilities - Helper functions for WhatsApp operations
 * This is part of the core framework - modify with caution
 */
export class WhatsAppUtils {
    static logger = new Logger('WhatsAppUtils');

    /**
     * Creates message options with default values
     * @param {string} userId - User ID for mentions
     * @param {Object} overrides - Optional overrides for default options
     * @returns {Object} Message options
     */
    static createMessageOptions(userId, overrides = {}) {
        return {
            delay: MESSAGE_DEFAULTS.DELAY,
            linkPreview: MESSAGE_DEFAULTS.LINK_PREVIEW,
            mentionsEveryOne: MESSAGE_DEFAULTS.MENTIONS_EVERYONE,
            mentioned: [userId],
            ...overrides
        };
    }

    /**
     * Sends a WhatsApp message with consistent parameters
     * @param {Object} whatsAppService - WhatsApp service instance
     * @param {string} userId - User ID to send message to
     * @param {string} message - Message text
     * @param {Object} options - Additional message options
     * @returns {Promise} Send message result
     */
    static async sendMessage(whatsAppService, userId, message, options = {}) {
        try {
            const messageOptions = this.createMessageOptions(userId, options);
            
            const result = await whatsAppService.sendMessage(userId, message, messageOptions);
            
            this.logger.debug(`Message sent to ${userId}`, {
                success: result.success,
                messageLength: message.length
            });
            
            return result;
        } catch (error) {
            this.logger.error('Error sending message via utils:', error, { userId, messageLength: message?.length });
            throw error;
        }
    }

    /**
     * Sends a WhatsApp image with consistent parameters
     * @param {Object} whatsAppService - WhatsApp service instance
     * @param {string} userId - User ID to send image to
     * @param {string} imageUrl - Image URL
     * @param {string} caption - Image caption
     * @param {Object} options - Additional message options
     * @returns {Promise} Send image result
     */
    static async sendImage(whatsAppService, userId, imageUrl, caption = '', options = {}) {
        try {
            const result = await whatsAppService.sendImage(userId, imageUrl, caption, options);
            
            this.logger.debug(`Image sent to ${userId}`, {
                success: result.success,
                captionLength: caption.length
            });
            
            return result;
        } catch (error) {
            this.logger.error('Error sending image via utils:', error, { userId, imageUrl });
            throw error;
        }
    }

    /**
     * Sends a WhatsApp sticker with consistent parameters
     * @param {Object} whatsAppService - WhatsApp service instance
     * @param {string} userId - User ID to send sticker to
     * @param {string} stickerUrl - Sticker URL
     * @param {Object} options - Additional options
     * @returns {Promise} Send sticker result
     */
    static async sendSticker(whatsAppService, userId, stickerUrl, options = {}) {
        try {
            const result = await whatsAppService.sendSticker(userId, stickerUrl, options);
            
            this.logger.debug(`Sticker sent to ${userId}`, {
                success: result.success,
                stickerUrl
            });
            
            return result;
        } catch (error) {
            this.logger.error('Error sending sticker via utils:', error, { userId, stickerUrl });
            throw error;
        }
    }

    /**
     * Sends a WhatsApp audio with consistent parameters
     * @param {Object} whatsAppService - WhatsApp service instance
     * @param {string} userId - User ID to send audio to
     * @param {string} audioUrl - Audio URL
     * @param {Object} options - Additional options
     * @returns {Promise} Send audio result
     */
    static async sendAudio(whatsAppService, userId, audioUrl, options = {}) {
        try {
            const result = await whatsAppService.sendAudio(userId, audioUrl, options);
            
            this.logger.debug(`Audio sent to ${userId}`, {
                success: result.success,
                audioUrl
            });
            
            return result;
        } catch (error) {
            this.logger.error('Error sending audio via utils:', error, { userId, audioUrl });
            throw error;
        }
    }

    /**
     * Sends typing presence indicator to show the bot is thinking
     * @param {Object} whatsAppService - WhatsApp service instance
     * @param {string} userId - User ID to send presence to
     * @param {string} presence - Presence type (composing, recording, etc.)
     * @param {number} delay - Delay in milliseconds
     * @returns {Promise} Send presence result
     */
    static async sendPresence(whatsAppService, userId, presence = 'composing', delay = 20000) {
        try {
            const result = await whatsAppService.sendPresence(userId, presence, delay);
            
            this.logger.debug(`Presence '${presence}' sent to ${userId}`, {
                success: result.success,
                delay
            });
            
            return result;
        } catch (error) {
            this.logger.warn('Error sending presence via utils:', { userId, presence, error: error.message });
            // Don't throw error for presence - it's not critical
            return { success: false, error: error.message };
        }
    }

    /**
     * Sends a poll/survey
     * @param {Object} whatsAppService - WhatsApp service instance
     * @param {string} userId - User ID to send poll to
     * @param {string} question - Poll question
     * @param {Array} options - Poll options
     * @param {Object} settings - Poll settings
     * @returns {Promise} Send poll result
     */
    static async sendPoll(whatsAppService, userId, question, options, settings = {}) {
        try {
            const result = await whatsAppService.sendPoll(userId, question, options, settings);
            
            this.logger.debug(`Poll sent to ${userId}`, {
                success: result.success,
                optionsCount: options.length
            });
            
            return result;
        } catch (error) {
            this.logger.error('Error sending poll via utils:', error, { userId, question });
            throw error;
        }
    }

    /**
     * Sends a list message
     * @param {Object} whatsAppService - WhatsApp service instance
     * @param {string} userId - User ID to send list to
     * @param {Object} listData - List message data
     * @returns {Promise} Send list result
     */
    static async sendList(whatsAppService, userId, listData) {
        try {
            const result = await whatsAppService.sendList(userId, listData);
            
            this.logger.debug(`List sent to ${userId}`, {
                success: result.success,
                sectionsCount: listData.sections?.length || 0
            });
            
            return result;
        } catch (error) {
            this.logger.error('Error sending list via utils:', error, { userId, listData });
            throw error;
        }
    }

    /**
     * Format user ID for display (remove WhatsApp suffix)
     * @param {string} userId - WhatsApp user ID
     * @returns {string} Formatted user ID
     */
    static formatUserIdForDisplay(userId) {
        return userId.replace('@s.whatsapp.net', '').replace('@g.us', '');
    }

    /**
     * Check if user ID is a group
     * @param {string} userId - WhatsApp user ID
     * @returns {boolean} True if group
     */
    static isGroupMessage(userId) {
        return userId.includes('@g.us');
    }

    /**
     * Check if message is from bot
     * @param {Object} messageKey - Message key object
     * @returns {boolean} True if from bot
     */
    static isFromBot(messageKey) {
        return messageKey.fromMe === true;
    }

    /**
     * Extract phone number from WhatsApp JID
     * @param {string} jid - WhatsApp JID
     * @returns {string} Phone number
     */
    static extractPhoneNumber(jid) {
        return jid.split('@')[0];
    }

    /**
     * Create WhatsApp JID from phone number
     * @param {string} phoneNumber - Phone number
     * @returns {string} WhatsApp JID
     */
    static createJidFromPhone(phoneNumber) {
        // Remove any non-numeric characters except +
        const cleanPhone = phoneNumber.replace(/[^\d+]/g, '');
        
        // Remove + if present
        const numericPhone = cleanPhone.replace('+', '');
        
        return `${numericPhone}@s.whatsapp.net`;
    }

    /**
     * Validate WhatsApp JID format
     * @param {string} jid - WhatsApp JID
     * @returns {boolean} True if valid
     */
    static isValidJid(jid) {
        if (!jid || typeof jid !== 'string') {
            return false;
        }
        
        // Check for individual chat format
        if (jid.includes('@s.whatsapp.net')) {
            const phone = jid.split('@')[0];
            return /^\d+$/.test(phone) && phone.length >= 10;
        }
        
        // Check for group chat format
        if (jid.includes('@g.us')) {
            return true; // Groups have complex IDs, just check format
        }
        
        return false;
    }

    /**
     * Create a quick reply structure
     * @param {string} text - Button text
     * @param {string} payload - Button payload/ID
     * @returns {Object} Quick reply object
     */
    static createQuickReply(text, payload) {
        return {
            text,
            payload
        };
    }

    /**
     * Create a URL button structure
     * @param {string} text - Button text
     * @param {string} url - Button URL
     * @returns {Object} URL button object
     */
    static createUrlButton(text, url) {
        return {
            text,
            url
        };
    }

    /**
     * Escape markdown characters in text
     * @param {string} text - Text to escape
     * @returns {string} Escaped text
     */
    static escapeMarkdown(text) {
        if (!text || typeof text !== 'string') {
            return text;
        }
        
        // Escape WhatsApp markdown special characters
        return text.replace(/[*_~`]/g, '\\$&');
    }

    /**
     * Create bold text
     * @param {string} text - Text to make bold
     * @returns {string} Bold text
     */
    static bold(text) {
        return `*${text}*`;
    }

    /**
     * Create italic text
     * @param {string} text - Text to make italic
     * @returns {string} Italic text
     */
    static italic(text) {
        return `_${text}_`;
    }

    /**
     * Create strikethrough text
     * @param {string} text - Text to strikethrough
     * @returns {string} Strikethrough text
     */
    static strikethrough(text) {
        return `~${text}~`;
    }

    /**
     * Create monospace text
     * @param {string} text - Text to make monospace
     * @returns {string} Monospace text
     */
    static monospace(text) {
        return `\`\`\`${text}\`\`\``;
    }

    /**
     * Truncate text to specified length
     * @param {string} text - Text to truncate
     * @param {number} maxLength - Maximum length
     * @param {string} suffix - Suffix to add if truncated
     * @returns {string} Truncated text
     */
    static truncateText(text, maxLength = 100, suffix = '...') {
        if (!text || text.length <= maxLength) {
            return text;
        }
        
        return text.substring(0, maxLength - suffix.length) + suffix;
    }

    /**
     * Sleep/delay utility
     * @param {number} ms - Milliseconds to sleep
     * @returns {Promise} Promise that resolves after delay
     */
    static sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Retry a function with exponential backoff
     * @param {Function} fn - Function to retry
     * @param {number} maxRetries - Maximum retry attempts
     * @param {number} baseDelay - Base delay in milliseconds
     * @returns {Promise} Function result
     */
    static async retry(fn, maxRetries = 3, baseDelay = 1000) {
        let lastError;
        
        for (let attempt = 0; attempt <= maxRetries; attempt++) {
            try {
                return await fn();
            } catch (error) {
                lastError = error;
                
                if (attempt === maxRetries) {
                    break;
                }
                
                const delay = baseDelay * Math.pow(2, attempt);
                this.logger.warn(`Retry attempt ${attempt + 1}/${maxRetries + 1} failed, retrying in ${delay}ms`, {
                    error: error.message
                });
                
                await this.sleep(delay);
            }
        }
        
        throw lastError;
    }
}
