import { Logger } from '../utils/logger.js';
import { WhatsAppUtils } from '../utils/whatsapp.utils.js';
import { MESSAGE_TYPES, ERROR_MESSAGES, ADMIN_CONFIG } from '../../config/constants.js';

/**
 * Message Handler Service - Routes and processes individual messages
 * This is part of the core framework - modify with caution
 */
export class MessageHandlerService {
    constructor(sessionService, whatsAppService, aiService) {
        this.sessionService = sessionService;
        this.whatsAppService = whatsAppService;
        this.aiService = aiService;
        this.logger = new Logger('MessageHandlerService');
        
        this.logger.info('Message Handler Service initialized');
    }

    /**
     * Routes messages to appropriate handlers based on message type
     * @param {Object} data - Message data from WhatsApp
     */
    async handleMessage(data) {
        const startTime = Date.now();
        
        try {
            switch (data.messageType) {
                case MESSAGE_TYPES.CONVERSATION:
                    return await this.handleTextMessage(data);
                case MESSAGE_TYPES.AUDIO:
                    return await this.handleAudioMessage(data);
                case MESSAGE_TYPES.IMAGE:
                    return await this.handleImageMessage(data);
                case MESSAGE_TYPES.DOCUMENT:
                    return await this.handleDocumentMessage(data);
                case MESSAGE_TYPES.VIDEO:
                    return await this.handleVideoMessage(data);
                case MESSAGE_TYPES.STICKER:
                    return await this.handleStickerMessage(data);
                case MESSAGE_TYPES.REACTION:
                    return await this.handleReactionMessage(data);
                default:
                    this.logger.warn('Unknown or unsupported message type:', data.messageType);
                    // Send a friendly message for unsupported types
                    if (data.key && !data.key.fromMe) {
                        await WhatsAppUtils.sendMessage(
                            this.whatsAppService, 
                            data.key.remoteJid, 
                            ERROR_MESSAGES.UNSUPPORTED_MESSAGE_TYPE
                        );
                    }
            }
        } catch (error) {
            const processingTime = Date.now() - startTime;
            this.logger.logMessageProcessing(
                data.key?.remoteJid,
                data.messageType,
                processingTime,
                false,
                { error: error.message }
            );
            throw error;
        }
    }

    /**
     * Checks if message should be processed
     * @param {Object} messageKey - Message key object
     * @param {string} userId - User ID
     * @returns {boolean} Whether message should be processed
     */
    shouldProcessMessage(messageKey, userId) {
        // Skip group messages (unless specifically enabled)
        if (WhatsAppUtils.isGroupMessage(userId)) {
            this.logger.debug('Skipping group message');
            return false;
        }
        
        // Always process messages from the bot owner (for commands like /resume, /stop)
        if (WhatsAppUtils.isFromBot(messageKey)) {
            this.logger.debug('Processing message from bot');
            return true;
        }
        
        return true;
    }

    /**
     * Checks if user is authorized to execute admin commands (/resume, /stop)
     * @param {Object} messageKey - Message key object
     * @param {string} userId - User ID
     * @returns {boolean} Whether user can execute admin commands
     */
    isAuthorizedForAdminCommands(messageKey, userId) {
        // Allow bot owner
        if (ADMIN_CONFIG.BOT_OWNER_PHONE && userId === `${ADMIN_CONFIG.BOT_OWNER_PHONE}@s.whatsapp.net`) {
            this.logger.debug('Admin command authorized: Bot owner');
            return true;
        }
        
        // Allow messages sent from bot phone (fromMe: true)
        if (WhatsAppUtils.isFromBot(messageKey)) {
            this.logger.debug('Admin command authorized: Message from bot phone');
            return true;
        }
        
        this.logger.debug(`Admin command denied for user ${userId} (not admin or fromMe)`);
        return false;
    }

    /**
     * Handle a text message
     * @param {Object} data - Text message data
     */
    async handleTextMessage(data) {
        const { key, message } = data;
        const { conversation } = message;
        const startTime = Date.now();
        
        try {
            const userInput = conversation;
            const userId = key.remoteJid;
            
            // Check if message should be processed
            if (!this.shouldProcessMessage(key, userId)) {
                this.logger.info(`Skipping message from ${userId} as it is not a valid user message.`);
                return;
            }
             
            this.logger.info(`Processing text message from ${userId}: "${userInput.substring(0, 50)}..."`);
            
            // Check for resume command
            if (userInput.toLowerCase().trim() === '/resume' || userInput.toLowerCase().trim() === '/botresume') {
                this.logger.info(`Resume command detected from ${userId}`);
                
                // Check authorization for admin commands
                if (!this.isAuthorizedForAdminCommands(key, userId)) {
                    this.logger.warn(`Unauthorized resume command attempt from ${userId}`);
                    await WhatsAppUtils.sendMessage(
                        this.whatsAppService, 
                        userId, 
                        ERROR_MESSAGES.UNAUTHORIZED_COMMAND
                    );
                    return;
                }
                
                return await this.handleResumeCommand(userId);
            }
            
            // Check for stop command
            if (userInput.toLowerCase().trim() === '/stop') {
                this.logger.info(`Stop command detected from ${userId}`);
                
                // Check authorization for admin commands
                if (!this.isAuthorizedForAdminCommands(key, userId)) {
                    this.logger.warn(`Unauthorized stop command attempt from ${userId}`);
                    await WhatsAppUtils.sendMessage(
                        this.whatsAppService, 
                        userId, 
                        ERROR_MESSAGES.UNAUTHORIZED_COMMAND
                    );
                    return;
                }
                
                return await this.handleStopCommand(userId);
            }
            
            // Check if human mode is enabled (AI should not respond)
            if (this.sessionService.isHumanModeEnabled(userId)) {
                this.logger.info(`Human mode enabled for ${userId}, skipping AI response`);
                
                // Add user message to history for human context
                this.sessionService.addMessageToHistory(userId, 'user', userInput);
                
                // Send a subtle indicator that the message was received but humans will respond
                // This could be optional based on your preference
                return;
            }
            
            // Send typing indicator to show the bot is thinking
            WhatsAppUtils.sendPresence(this.whatsAppService, userId, 'composing', 20000);
            
            // Add user message to conversation history
            this.sessionService.addMessageToHistory(userId, 'user', userInput);
            
            // Get conversation history for AI context
            const conversationHistory = this.sessionService.getConversationHistory(userId);
            
            // Process message with AI service
            const aiResponse = await this.aiService.processMessage(
                userInput, 
                conversationHistory, 
                userId,
                { messageData: data }
            );
            
            // Check if AI wants to enable human mode
            if (aiResponse?.enableHumanMode) {
                this.logger.info(`AI triggered human mode for ${userId}:`, { 
                    reason: aiResponse.reason, 
                    userInput: userInput.substring(0, 100) 
                });
                const success = await this.handleHumanModeActivation(userId, aiResponse.reason || 'Complex workflow detected', userInput);
                if (success) {
                    this.logger.info(`Human mode activation completed successfully for ${userId}`);
                    return; // Important: Return here to prevent further AI processing
                } else {
                    this.logger.error(`Human mode activation failed for ${userId}, continuing with AI response`);
                }
            }
            
            const textToSend = aiResponse?.text || ERROR_MESSAGES.GENERIC;
            this.logger.info(`AI response for ${userId}: "${textToSend.substring(0, 50)}..."`);
            
            // Add AI response to conversation history
            if (textToSend) {
                this.sessionService.addMessageToHistory(userId, 'assistant', textToSend);
            }
            
            // Send the AI response back to the user via WhatsApp
            const result = await WhatsAppUtils.sendMessage(this.whatsAppService, userId, textToSend);
            
            // Handle sticker if AI returned one
            if (aiResponse?.stickerUrl) {
                await WhatsAppUtils.sendSticker(this.whatsAppService, userId, aiResponse.stickerUrl);
            }
            
            const processingTime = Date.now() - startTime;
            this.logger.logMessageProcessing(userId, MESSAGE_TYPES.CONVERSATION, processingTime, true);
            this.logger.info(`Message sent successfully to ${userId}`);
            return result;
            
        } catch (error) {
            const processingTime = Date.now() - startTime;
            this.logger.logMessageProcessing(userId, MESSAGE_TYPES.CONVERSATION, processingTime, false, { error: error.message });
            this.logger.error('Error handling text message:', error);
            
            // Send error message to user
            try {
                await WhatsAppUtils.sendMessage(this.whatsAppService, key.remoteJid, ERROR_MESSAGES.GENERIC);
            } catch (sendError) {
                this.logger.error('Error sending error message:', sendError);
            }
        }
    }

    /**
     * Handle an audio message
     * @param {Object} data - Audio message data
     */
    async handleAudioMessage(data) {
        const { key, message } = data;
        const { audioMessage, mediaUrl } = message;
        const startTime = Date.now();
        
        try {
            const userId = key.remoteJid;
            
            // Check if message should be processed
            if (!this.shouldProcessMessage(key, userId)) {
                return;
            }
            
            // Check if human mode is enabled (AI should not respond)
            if (this.sessionService.isHumanModeEnabled(userId)) {
                this.logger.info(`Human mode enabled for ${userId}, skipping AI response for audio message`);
                return;
            }
            
            this.logger.info('Processing audio message:', { 
                userId, 
                duration: audioMessage.seconds,
                mediaUrl: mediaUrl ? 'present' : 'not present',
                mimetype: audioMessage.mimetype
            });

            // Send typing indicator to show the bot is thinking
            WhatsAppUtils.sendPresence(this.whatsAppService, userId, 'composing', 20000);

            if (!mediaUrl) {
                this.logger.warn('No media URL found for audio message');
                await WhatsAppUtils.sendMessage(this.whatsAppService, userId, ERROR_MESSAGES.AUDIO_PROCESSING_ERROR);
                return;
            }

            // Get conversation history for AI context
            const conversationHistory = this.sessionService.getConversationHistory(userId);
            
            // Process audio message with AI service
            const aiResponse = await this.aiService.processAudioMessage(
                mediaUrl,
                audioMessage.mimetype,
                conversationHistory,
                userId,
                { messageData: data }
            );
            
            // Check if AI wants to enable human mode
            if (aiResponse?.enableHumanMode) {
                this.logger.info(`AI triggered human mode for audio message from ${userId}:`, { 
                    reason: aiResponse.reason 
                });
                const success = await this.handleHumanModeActivation(userId, aiResponse.reason || 'Complex audio content detected', '[Audio Message]');
                if (success) {
                    this.logger.info(`Human mode activation completed successfully for ${userId}`);
                    return;
                } else {
                    this.logger.error(`Human mode activation failed for ${userId}, continuing with AI response`);
                }
            }
            
            const textToSend = aiResponse?.text || ERROR_MESSAGES.GENERIC;
            this.logger.info(`AI response for audio from ${userId}: "${textToSend.substring(0, 50)}..."`);
            
            // Add AI response to conversation history
            if (textToSend) {
                this.sessionService.addMessageToHistory(userId, 'assistant', textToSend);
            }
            
            // Send the AI response back to the user via WhatsApp
            const result = await WhatsAppUtils.sendMessage(this.whatsAppService, userId, textToSend);
            
            // Handle sticker if AI returned one
            if (aiResponse?.stickerUrl) {
                await WhatsAppUtils.sendSticker(this.whatsAppService, userId, aiResponse.stickerUrl);
            }
            
            const processingTime = Date.now() - startTime;
            this.logger.logMessageProcessing(userId, MESSAGE_TYPES.AUDIO, processingTime, true);
            this.logger.info(`Audio response sent successfully to ${userId}`);
            return result;
            
        } catch (error) {
            const processingTime = Date.now() - startTime;
            this.logger.logMessageProcessing(userId, MESSAGE_TYPES.AUDIO, processingTime, false, { error: error.message });
            this.logger.error('Error handling audio message:', error);
            
            // Send error message to user
            try {
                await WhatsAppUtils.sendMessage(this.whatsAppService, key.remoteJid, ERROR_MESSAGES.AUDIO_PROCESSING_ERROR);
            } catch (sendError) {
                this.logger.error('Error sending error message:', sendError);
            }
        }
    }

    /**
     * Handle an image message
     * @param {Object} data - Image message data
     */
    async handleImageMessage(data) {
        const { key, message } = data;
        const { imageMessage, mediaUrl } = message;
        const startTime = Date.now();
        
        try {
            const userId = key.remoteJid;
            
            // Check if message should be processed
            if (!this.shouldProcessMessage(key, userId)) {
                return;
            }
            
            // Check if human mode is enabled (AI should not respond)
            if (this.sessionService.isHumanModeEnabled(userId)) {
                this.logger.info(`Human mode enabled for ${userId}, skipping AI response for image message`);
                return;
            }
            
            this.logger.info('Processing image message:', { 
                userId, 
                dimensions: `${imageMessage.width}x${imageMessage.height}`,
                mediaUrl: mediaUrl ? 'present' : 'not present',
                mimetype: imageMessage.mimetype
            });

            // Send typing indicator to show the bot is thinking
            WhatsAppUtils.sendPresence(this.whatsAppService, userId, 'composing', 20000);

            if (!mediaUrl) {
                this.logger.warn('No media URL found for image message');
                await WhatsAppUtils.sendMessage(this.whatsAppService, userId, ERROR_MESSAGES.IMAGE_PROCESSING_ERROR);
                return;
            }

            // Get conversation history for AI context
            const conversationHistory = this.sessionService.getConversationHistory(userId);
            
            // Process image message with AI service
            const aiResponse = await this.aiService.processImageMessage(
                mediaUrl,
                imageMessage.mimetype,
                conversationHistory,
                userId,
                { messageData: data }
            );
            
            // Check if AI wants to enable human mode
            if (aiResponse?.enableHumanMode) {
                this.logger.info(`AI triggered human mode for image message from ${userId}:`, { 
                    reason: aiResponse.reason 
                });
                const success = await this.handleHumanModeActivation(userId, aiResponse.reason || 'Complex image content detected', '[Image Message]');
                if (success) {
                    this.logger.info(`Human mode activation completed successfully for ${userId}`);
                    return;
                } else {
                    this.logger.error(`Human mode activation failed for ${userId}, continuing with AI response`);
                }
            }
            
            const textToSend = aiResponse?.text || ERROR_MESSAGES.GENERIC;
            this.logger.info(`AI response for image from ${userId}: "${textToSend.substring(0, 50)}..."`);
            
            // Add AI response to conversation history
            if (textToSend) {
                this.sessionService.addMessageToHistory(userId, 'assistant', textToSend);
            }
            
            // Send the AI response back to the user via WhatsApp
            const result = await WhatsAppUtils.sendMessage(this.whatsAppService, userId, textToSend);
            
            // Handle sticker if AI returned one
            if (aiResponse?.stickerUrl) {
                await WhatsAppUtils.sendSticker(this.whatsAppService, userId, aiResponse.stickerUrl);
            }
            
            const processingTime = Date.now() - startTime;
            this.logger.logMessageProcessing(userId, MESSAGE_TYPES.IMAGE, processingTime, true);
            this.logger.info(`Image response sent successfully to ${userId}`);
            return result;
            
        } catch (error) {
            const processingTime = Date.now() - startTime;
            this.logger.logMessageProcessing(userId, MESSAGE_TYPES.IMAGE, processingTime, false, { error: error.message });
            this.logger.error('Error handling image message:', error);
            
            // Send error message to user
            try {
                await WhatsAppUtils.sendMessage(this.whatsAppService, key.remoteJid, ERROR_MESSAGES.IMAGE_PROCESSING_ERROR);
            } catch (sendError) {
                this.logger.error('Error sending error message:', sendError);
            }
        }
    }

    /**
     * Handle a document message
     * @param {Object} data - Document message data
     */
    async handleDocumentMessage(data) {
        const { key, message } = data;
        const { documentMessage, mediaUrl } = message;
        const startTime = Date.now();
        
        try {
            const userId = key.remoteJid;
            
            // Check if message should be processed
            if (!this.shouldProcessMessage(key, userId)) {
                return;
            }
            
            // Check if human mode is enabled (AI should not respond)
            if (this.sessionService.isHumanModeEnabled(userId)) {
                this.logger.info(`Human mode enabled for ${userId}, skipping AI response for document message`);
                return;
            }
            
            this.logger.info('Processing document message:', { 
                userId, 
                fileName: documentMessage.fileName,
                mediaUrl: mediaUrl ? 'present' : 'not present',
                mimetype: documentMessage.mimetype
            });

            // Send typing indicator to show the bot is thinking
            WhatsAppUtils.sendPresence(this.whatsAppService, userId, 'composing', 20000);

            if (!mediaUrl) {
                this.logger.warn('No media URL found for document message');
                await WhatsAppUtils.sendMessage(this.whatsAppService, userId, ERROR_MESSAGES.MEDIA_DOWNLOAD_ERROR);
                return;
            }

            // Get conversation history for AI context
            const conversationHistory = this.sessionService.getConversationHistory(userId);
            
            // Process document message with AI service
            const aiResponse = await this.aiService.processDocumentMessage(
                mediaUrl,
                documentMessage.mimetype,
                documentMessage.fileName,
                conversationHistory,
                userId,
                { messageData: data }
            );
            
            // Check if AI wants to enable human mode
            if (aiResponse?.enableHumanMode) {
                this.logger.info(`AI triggered human mode for document message from ${userId}:`, { 
                    reason: aiResponse.reason,
                    fileName: documentMessage.fileName
                });
                const success = await this.handleHumanModeActivation(userId, aiResponse.reason || 'Complex document content detected', '[Document Message]');
                if (success) {
                    this.logger.info(`Human mode activation completed successfully for ${userId}`);
                    return;
                } else {
                    this.logger.error(`Human mode activation failed for ${userId}, continuing with AI response`);
                }
            }
            
            const textToSend = aiResponse?.text || ERROR_MESSAGES.GENERIC;
            this.logger.info(`AI response for document from ${userId}: "${textToSend.substring(0, 50)}..."`);
            
            // Add AI response to conversation history
            if (textToSend) {
                this.sessionService.addMessageToHistory(userId, 'assistant', textToSend);
            }
            
            // Send the AI response back to the user via WhatsApp
            const result = await WhatsAppUtils.sendMessage(this.whatsAppService, userId, textToSend);
            
            // Handle sticker if AI returned one
            if (aiResponse?.stickerUrl) {
                await WhatsAppUtils.sendSticker(this.whatsAppService, userId, aiResponse.stickerUrl);
            }
            
            const processingTime = Date.now() - startTime;
            this.logger.logMessageProcessing(userId, MESSAGE_TYPES.DOCUMENT, processingTime, true);
            this.logger.info(`Document response sent successfully to ${userId}`);
            return result;
            
        } catch (error) {
            const processingTime = Date.now() - startTime;
            this.logger.logMessageProcessing(userId, MESSAGE_TYPES.DOCUMENT, processingTime, false, { error: error.message });
            this.logger.error('Error handling document message:', error);
            
            // Send error message to user
            try {
                await WhatsAppUtils.sendMessage(this.whatsAppService, key.remoteJid, ERROR_MESSAGES.MEDIA_DOWNLOAD_ERROR);
            } catch (sendError) {
                this.logger.error('Error sending error message:', sendError);
            }
        }
    }

    /**
     * Handle a video message (placeholder)
     * @param {Object} data - Video message data
     */
    async handleVideoMessage(data) {
        this.logger.debug('Video message received - forwarding to AI service');
        
        // For now, treat videos similarly to images
        return await this.handleImageMessage(data);
    }

    /**
     * Handle a sticker message (placeholder)
     * @param {Object} data - Sticker message data
     */
    async handleStickerMessage(data) {
        this.logger.debug('Sticker message received - acknowledging');
        
        const userId = data.key.remoteJid;
        
        // Simple acknowledgment for stickers
        if (!this.sessionService.isHumanModeEnabled(userId)) {
            await WhatsAppUtils.sendMessage(
                this.whatsAppService,
                userId,
                "Thanks for the sticker! 😊 How can I help you today?"
            );
        }
    }

    /**
     * Handle a reaction message (placeholder)
     * @param {Object} data - Reaction message data
     */
    async handleReactionMessage(data) {
        this.logger.debug('Reaction message received');
        // Reactions are typically just acknowledgments, no response needed
    }

    /**
     * Handle the /resume command to disable human mode and restart AI responses
     * @param {string} userId - User ID
     */
    async handleResumeCommand(userId) {
        try {
            this.logger.info(`Resume command received from ${userId}`);
            
            // Check if human mode is actually enabled
            if (!this.sessionService.isHumanModeEnabled(userId)) {
                const message = ERROR_MESSAGES.HUMAN_MODE_ALREADY_DISABLED;
                await WhatsAppUtils.sendMessage(this.whatsAppService, userId, message);
                return;
            }
            
            // Get human mode details for the response
            const humanModeDetails = this.sessionService.getHumanModeDetails(userId);
            
            // Disable human mode
            const success = this.sessionService.disableHumanMode(userId);
            
            if (success) {
                // Add system message to conversation history
                this.sessionService.addSystemMessage(userId, 'Human mode disabled, AI responses resumed');
                
                // Prepare resume message
                const durationText = humanModeDetails?.durationMinutes > 0 
                    ? ` for ${humanModeDetails.durationMinutes} minutes`
                    : '';
                
                const resumeMessage = `✅ **AI Assistant Reactivated!**\n\n` +
                    `Human support mode was active${durationText}. ` +
                    `I'm now ready to help you again with automated responses.\n\n` +
                    `How can I assist you? 😊`;
                
                await WhatsAppUtils.sendMessage(this.whatsAppService, userId, resumeMessage);
                
                this.logger.info(`Human mode disabled successfully for ${userId}`);
            } else {
                await WhatsAppUtils.sendMessage(
                    this.whatsAppService, 
                    userId, 
                    "There was an issue reactivating automatic mode. Please try again."
                );
            }
        } catch (error) {
            this.logger.error('Error handling resume command:', error);
            await WhatsAppUtils.sendMessage(
                this.whatsAppService, 
                userId, 
                ERROR_MESSAGES.GENERIC
            );
        }
    }

    /**
     * Handle stop command - Kill switch to immediately stop all bot activity
     * @param {string} userId - User ID
     */
    async handleStopCommand(userId) {
        try {
            this.logger.info(`Stop command received from ${userId}`);
            
            // Enable human mode with "stop" reason
            const success = this.sessionService.enableHumanMode(userId, 'User requested immediate stop');
            
            if (success) {
                // Clear conversation history to reset context
                this.sessionService.clearConversationHistory(userId);
                
                // Add system message
                this.sessionService.addSystemMessage(userId, 'Bot stopped by user command');
                
                // Send stop confirmation message
                const stopMessage = `🛑 **AI Assistant Paused**\n\n` +
                    `The AI assistant has been paused as requested. ` +
                    `Conversation history has been cleared.\n\n` +
                    `To reactivate automatic responses, type: */resume*`;
                
                await WhatsAppUtils.sendMessage(this.whatsAppService, userId, stopMessage);
                
                this.logger.info(`Bot stopped successfully for ${userId}`);
            } else {
                await WhatsAppUtils.sendMessage(
                    this.whatsAppService, 
                    userId, 
                    "There was an issue stopping the bot. Please try again."
                );
            }
        } catch (error) {
            this.logger.error('Error handling stop command:', error);
            await WhatsAppUtils.sendMessage(
                this.whatsAppService, 
                userId, 
                ERROR_MESSAGES.GENERIC
            );
        }
    }

    /**
     * Handle AI-triggered human mode activation
     * @param {string} userId - User ID
     * @param {string} reason - Reason for enabling human mode
     * @param {string} userQuery - Original user query that triggered human mode
     * @returns {boolean} Success status
     */
    async handleHumanModeActivation(userId, reason, userQuery = '') {
        try {
            this.logger.info(`AI requesting human mode activation for ${userId}:`, { reason, userQuery: userQuery.substring(0, 100) });
            
            // Check if human mode is already enabled
            if (this.sessionService.isHumanModeEnabled(userId)) {
                this.logger.warn(`Human mode already enabled for ${userId}, skipping activation`);
                return true;
            }
            
            // Enable human mode
            const success = this.sessionService.enableHumanMode(userId, reason);
            
            if (success) {
                this.logger.info(`Human mode enabled successfully for ${userId}`);
                
                // Add system message to conversation history
                this.sessionService.addSystemMessage(userId, `Human mode enabled: ${reason}`);
                
                // Send admin notifications
                await this.sendAdminNotifications(userId, reason, userQuery);
                
                // Prepare handover message
                const handoverMessage = `🤝 **Transfer to Human Support**\n\n` +
                    `I've detected that your query requires personalized attention. ` +
                    `A member of our team will assist you shortly.\n\n` +
                    `**Reason**: ${reason}\n\n` +
                    `To reactivate automatic responses anytime, type: */resume*`;
                
                await WhatsAppUtils.sendMessage(this.whatsAppService, userId, handoverMessage);
                
                this.logger.info(`Human mode handover completed for ${userId}`);
                return true;
            } else {
                // If enabling human mode failed, continue with normal AI response
                this.logger.error(`Failed to enable human mode for ${userId}, session service returned false`);
                return false;
            }
            
        } catch (error) {
            this.logger.error('Error handling human mode activation:', error);
            return false;
        }
    }

    /**
     * Send admin notifications when human mode is activated
     * @param {string} userId - User ID who triggered human mode
     * @param {string} reason - Reason for human mode activation
     * @param {string} userQuery - Original user query that triggered human mode
     */
    async sendAdminNotifications(userId, reason, userQuery) {
        try {
            this.logger.info(`Attempting to send admin notifications for ${userId}:`, { 
                enabled: ADMIN_CONFIG.ENABLE_NOTIFICATIONS,
                contactsCount: ADMIN_CONFIG.NOTIFICATION_CONTACTS.length,
                reason 
            });
            
            // Check if admin notifications are enabled
            if (!ADMIN_CONFIG.ENABLE_NOTIFICATIONS || !ADMIN_CONFIG.NOTIFICATION_CONTACTS.length) {
                this.logger.warn('Admin notifications disabled or no contacts configured', {
                    enabled: ADMIN_CONFIG.ENABLE_NOTIFICATIONS,
                    contacts: ADMIN_CONFIG.NOTIFICATION_CONTACTS
                });
                return;
            }
            
            // Format user ID for display (remove @s.whatsapp.net)
            const displayUserId = WhatsAppUtils.formatUserIdForDisplay(userId);
            
            // Create notification message
            const notificationMessage = `🚨 **Alert: Human Mode Activated**\n\n` +
                `📱 **User**: +${displayUserId}\n` +
                `⏰ **Time**: ${new Date().toLocaleString()}\n` +
                `🔍 **Reason**: ${reason}\n\n` +
                `💬 **Original query**:\n"${userQuery?.substring(0, 200)}${userQuery?.length > 200 ? '...' : ''}"\n\n` +
                `👥 **Action required**: A user needs direct human attention.`;

            // Send notification to all admin contacts
            for (const adminContact of ADMIN_CONFIG.NOTIFICATION_CONTACTS) {
                try {
                    const adminJid = WhatsAppUtils.createJidFromPhone(adminContact);
                    this.logger.info(`Sending admin notification to ${adminContact}`);
                    await WhatsAppUtils.sendMessage(this.whatsAppService, adminJid, notificationMessage);
                    this.logger.info(`Admin notification sent successfully to ${adminContact}`);
                } catch (error) {
                    this.logger.error(`Failed to send admin notification to ${adminContact}:`, error);
                }
            }

            this.logger.info(`Admin notifications process completed for user ${userId}`);
        } catch (error) {
            this.logger.error('Error sending admin notifications:', error);
        }
    }
}
