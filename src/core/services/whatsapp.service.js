import axios from 'axios';
import { Logger } from '../utils/logger.js';
import { API_CONFIG, MESSAGE_DEFAULTS } from '../../config/constants.js';

/**
 * WhatsApp Service - Handles all Evolution API communications
 * This is part of the core framework - modify with caution
 */
export class WhatsAppService {
    constructor() {
        this.logger = new Logger('WhatsAppService');
        this.apiConfig = API_CONFIG;
        this.logger.info('WhatsApp Service initialized');
    }

    /**
     * Send a text message
     * @param {string} jid - WhatsApp JID (user ID)
     * @param {string} text - Message text
     * @param {Object} options - Additional options
     * @returns {Promise<Object>} API response
     */
    async sendMessage(jid, text, options = {}) {
        const startTime = Date.now();
        const url = `${this.apiConfig.BASE_URL}/message/sendText/${this.apiConfig.INSTANCE_NAME}`;
        
        const data = {
            number: jid,
            text: text,
            delay: options.delay ?? MESSAGE_DEFAULTS.DELAY,
            linkPreview: options.linkPreview ?? MESSAGE_DEFAULTS.LINK_PREVIEW,
            mentionsEveryOne: options.mentionsEveryOne ?? MESSAGE_DEFAULTS.MENTIONS_EVERYONE,
            mentioned: options.mentioned || [jid],
            quoted: options.quoted || undefined
        };

        try {
            const response = await axios.post(url, data, {
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': this.apiConfig.API_KEY
                },
                timeout: 30000
            });

            const duration = Date.now() - startTime;
            this.logger.logApiCall('POST', url, response.status, duration, { jid, textLength: text.length });
            
            return {
                success: response.status === 201 || response.status === 200,
                data: response.data,
                status: response.status
            };
        } catch (error) {
            const duration = Date.now() - startTime;
            this.logger.logApiCall('POST', url, error.response?.status || 0, duration, { 
                jid, 
                error: error.message,
                textLength: text.length 
            });
            
            throw new Error(`Failed to send message: ${error.message}`);
        }
    }

    /**
     * Send an image with caption
     * @param {string} jid - WhatsApp JID
     * @param {string} imageUrl - Image URL
     * @param {string} caption - Image caption
     * @param {Object} options - Additional options
     * @returns {Promise<Object>} API response
     */
    async sendImage(jid, imageUrl, caption = '', options = {}) {
        const startTime = Date.now();
        const url = `${this.apiConfig.BASE_URL}/message/sendMedia/${this.apiConfig.INSTANCE_NAME}`;
        
        const data = {
            number: jid,
            options: {
                delay: options.delay ?? MESSAGE_DEFAULTS.DELAY,
                presence: 'composing'
            },
            mediaMessage: {
                mediatype: 'image',
                caption: caption,
                media: imageUrl
            }
        };

        try {
            const response = await axios.post(url, data, {
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': this.apiConfig.API_KEY
                },
                timeout: 45000
            });

            const duration = Date.now() - startTime;
            this.logger.logApiCall('POST', url, response.status, duration, { jid, mediaType: 'image' });
            
            return {
                success: response.status === 201 || response.status === 200,
                data: response.data,
                status: response.status
            };
        } catch (error) {
            const duration = Date.now() - startTime;
            this.logger.error('Failed to send image', error, { jid, imageUrl });
            throw new Error(`Failed to send image: ${error.message}`);
        }
    }

    /**
     * Send an audio message
     * @param {string} jid - WhatsApp JID
     * @param {string} audioUrl - Audio URL
     * @param {Object} options - Additional options
     * @returns {Promise<Object>} API response
     */
    async sendAudio(jid, audioUrl, options = {}) {
        const startTime = Date.now();
        const url = `${this.apiConfig.BASE_URL}/message/sendWhatsAppAudio/${this.apiConfig.INSTANCE_NAME}`;
        
        const data = {
            number: jid,
            options: {
                delay: options.delay ?? MESSAGE_DEFAULTS.DELAY,
                presence: 'recording',
                encoding: true
            },
            audioMessage: {
                audio: audioUrl
            }
        };

        try {
            const response = await axios.post(url, data, {
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': this.apiConfig.API_KEY
                },
                timeout: 60000
            });

            const duration = Date.now() - startTime;
            this.logger.logApiCall('POST', url, response.status, duration, { jid, mediaType: 'audio' });
            
            return {
                success: response.status === 201 || response.status === 200,
                data: response.data,
                status: response.status
            };
        } catch (error) {
            const duration = Date.now() - startTime;
            this.logger.error('Failed to send audio', error, { jid, audioUrl });
            throw new Error(`Failed to send audio: ${error.message}`);
        }
    }

    /**
     * Send a sticker
     * @param {string} jid - WhatsApp JID
     * @param {string} stickerUrl - Sticker URL
     * @param {Object} options - Additional options
     * @returns {Promise<Object>} API response
     */
    async sendSticker(jid, stickerUrl, options = {}) {
        const startTime = Date.now();
        const url = `${this.apiConfig.BASE_URL}/message/sendSticker/${this.apiConfig.INSTANCE_NAME}`;
        
        const data = {
            number: jid,
            sticker: stickerUrl,
            delay: options.delay ?? MESSAGE_DEFAULTS.DELAY,
            linkPreview: options.linkPreview ?? MESSAGE_DEFAULTS.LINK_PREVIEW,
            mentionsEveryOne: options.mentionsEveryOne ?? MESSAGE_DEFAULTS.MENTIONS_EVERYONE,
            mentioned: options.mentioned || [jid],
            quoted: options.quoted || undefined
        };

        try {
            const response = await axios.post(url, data, {
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': this.apiConfig.API_KEY
                },
                timeout: 30000
            });

            const duration = Date.now() - startTime;
            this.logger.logApiCall('POST', url, response.status, duration, { jid, mediaType: 'sticker' });
            
            return {
                success: response.status === 201 || response.status === 200,
                data: response.data,
                status: response.status
            };
        } catch (error) {
            const duration = Date.now() - startTime;
            this.logger.error('Failed to send sticker', error, { jid, stickerUrl });
            throw new Error(`Failed to send sticker: ${error.message}`);
        }
    }

    /**
     * Send typing presence indicator
     * @param {string} jid - WhatsApp JID
     * @param {string} presence - Presence type ('composing', 'recording', etc.)
     * @param {number} delay - Delay in milliseconds
     * @returns {Promise<Object>} API response
     */
    async sendPresence(jid, presence = 'composing', delay = 20000) {
        const startTime = Date.now();
        const url = `${this.apiConfig.BASE_URL}/chat/sendPresence/${this.apiConfig.INSTANCE_NAME}`;
        
        const data = {
            number: jid,
            presence: presence,
            delay: delay,
            options: {
                delay: delay,
                presence: presence,
                number: jid
            }
        };

        try {
            const response = await axios.post(url, data, {
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': this.apiConfig.API_KEY
                },
                timeout: 10000
            });

            const duration = Date.now() - startTime;
            this.logger.debug(`Presence '${presence}' sent to ${jid} (${duration}ms)`);
            
            return {
                success: response.status === 201 || response.status === 200,
                data: response.data,
                status: response.status
            };
        } catch (error) {
            const duration = Date.now() - startTime;
            this.logger.warn('Failed to send presence', { jid, presence, error: error.message, duration });
            // Don't throw error for presence - it's not critical
            return { success: false, error: error.message };
        }
    }

    /**
     * Send a poll/survey
     * @param {string} jid - WhatsApp JID
     * @param {string} question - Poll question
     * @param {Array} options - Poll options
     * @param {Object} settings - Poll settings
     * @returns {Promise<Object>} API response
     */
    async sendPoll(jid, question, options, settings = {}) {
        const startTime = Date.now();
        const url = `${this.apiConfig.BASE_URL}/message/sendPoll/${this.apiConfig.INSTANCE_NAME}`;
        
        const data = {
            number: jid,
            options: {
                delay: settings.delay ?? MESSAGE_DEFAULTS.DELAY,
                presence: 'composing'
            },
            pollMessage: {
                name: question,
                selectableCount: settings.selectableCount || 1,
                values: options
            }
        };

        try {
            const response = await axios.post(url, data, {
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': this.apiConfig.API_KEY
                },
                timeout: 30000
            });

            const duration = Date.now() - startTime;
            this.logger.logApiCall('POST', url, response.status, duration, { jid, optionsCount: options.length });
            
            return {
                success: response.status === 201 || response.status === 200,
                data: response.data,
                status: response.status
            };
        } catch (error) {
            const duration = Date.now() - startTime;
            this.logger.error('Failed to send poll', error, { jid, question });
            throw new Error(`Failed to send poll: ${error.message}`);
        }
    }

    /**
     * Send a list message
     * @param {string} jid - WhatsApp JID
     * @param {Object} listData - List message data
     * @returns {Promise<Object>} API response
     */
    async sendList(jid, listData) {
        const startTime = Date.now();
        const url = `${this.apiConfig.BASE_URL}/message/sendList/${this.apiConfig.INSTANCE_NAME}`;
        
        const data = {
            number: jid,
            title: listData.title || 'Menu',
            description: listData.description || 'Please select an option',
            buttonText: listData.buttonText || 'View Options',
            footerText: listData.footerText || '',
            sections: listData.sections || [],
            delay: MESSAGE_DEFAULTS.DELAY
        };

        try {
            const response = await axios.post(url, data, {
                headers: {
                    'Content-Type': 'application/json',
                    'apikey': this.apiConfig.API_KEY
                },
                timeout: 30000
            });

            const duration = Date.now() - startTime;
            this.logger.logApiCall('POST', url, response.status, duration, { jid, sectionsCount: data.sections.length });
            
            return {
                success: response.status === 201 || response.status === 200,
                data: response.data,
                status: response.status
            };
        } catch (error) {
            const duration = Date.now() - startTime;
            this.logger.error('Failed to send list', error, { jid, listData });
            throw new Error(`Failed to send list: ${error.message}`);
        }
    }

    /**
     * Health check for WhatsApp service
     * @returns {Promise<Object>} Health status
     */
    async healthCheck() {
        try {
            const startTime = Date.now();
            const url = `${this.apiConfig.BASE_URL}/instance/connectionState/${this.apiConfig.INSTANCE_NAME}`;
            
            const response = await axios.get(url, {
                headers: {
                    'apikey': this.apiConfig.API_KEY
                },
                timeout: 10000
            });

            const duration = Date.now() - startTime;
            
            return {
                status: 'healthy',
                connected: true,
                instance: this.apiConfig.INSTANCE_NAME,
                responseTime: duration,
                data: response.data
            };
        } catch (error) {
            return {
                status: 'unhealthy',
                connected: false,
                instance: this.apiConfig.INSTANCE_NAME,
                error: error.message
            };
        }
    }
}
