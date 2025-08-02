import { Logger } from '../utils/logger.js';
import { WhatsAppUtils } from '../utils/whatsapp.utils.js';
import { MESSAGE_TYPES, ERROR_MESSAGES } from '../../config/constants.js';

/**
 * Message Batch Processor Service
 * Handles intelligent processing of batched messages from Redis
 * This is part of the core framework - modify with caution
 */
export class MessageBatchProcessor {
    constructor(sessionService, whatsAppService, aiService) {
        this.sessionService = sessionService;
        this.whatsAppService = whatsAppService;
        this.aiService = aiService;
        this.logger = new Logger('MessageBatchProcessor');
        
        this.logger.info('Message Batch Processor initialized');
    }

    /**
     * Process a batch of messages for a user
     * @param {Array} messages - Array of message objects to process
     */
    async processBatch(messages) {
        if (!messages || messages.length === 0) {
            this.logger.warn('No messages to process in batch');
            return;
        }

        const userId = messages[0].key.remoteJid;
        const startTime = Date.now();
        
        this.logger.info(`🔄 Processing batch of ${messages.length} messages for user ${userId}`);

        try {
            // Check if user is in human mode - if so, just add to history and skip AI processing
            if (this.sessionService.isHumanModeEnabled(userId)) {
                this.logger.info(`Human mode enabled for ${userId}, adding batched messages to history only`);
                await this.addBatchToHistory(messages);
                return;
            }

            // Process based on message types and content
            await this.processMessageBatch(messages);

            const processingTime = Date.now() - startTime;
            this.logger.logBatchProcessing(userId, messages.length, processingTime, 'completed');

        } catch (error) {
            const processingTime = Date.now() - startTime;
            this.logger.error('❌ Error processing message batch:', error);
            this.logger.logBatchProcessing(userId, messages.length, processingTime, 'error', { error: error.message });
            
            // Send error message to user
            try {
                await WhatsAppUtils.sendMessage(
                    this.whatsAppService,
                    userId,
                    ERROR_MESSAGES.GENERIC
                );
            } catch (sendError) {
                this.logger.error('Error sending batch error message:', sendError);
            }
        }
    }

    /**
     * Add all messages in batch to conversation history
     * @param {Array} messages - Array of message objects
     */
    async addBatchToHistory(messages) {
        for (const messageData of messages) {
            try {
                const userId = messageData.key.remoteJid;
                const messageContent = this.extractMessageContent(messageData);
                
                if (messageContent) {
                    this.sessionService.addMessageToHistory(userId, 'user', messageContent);
                }
            } catch (error) {
                this.logger.error('Error adding message to history:', error);
            }
        }
    }

    /**
     * Process the batch of messages intelligently
     * @param {Array} messages - Array of message objects
     */
    async processMessageBatch(messages) {
        const userId = messages[0].key.remoteJid;
        
        // Analyze the batch to determine processing strategy
        const batchAnalysis = this.analyzeBatch(messages);
        
        this.logger.info(`📊 Batch analysis for ${userId}:`, batchAnalysis);

        // Send typing indicator for the entire batch processing
        WhatsAppUtils.sendPresence(this.whatsAppService, userId, 'composing', 15000);

        // Execute processing strategy
        switch (batchAnalysis.strategy) {
            case 'COMBINE_TEXT':
                await this.processCombinedTextMessages(messages, batchAnalysis);
                break;
            case 'SEQUENTIAL_MEDIA':
                await this.processSequentialMediaMessages(messages, batchAnalysis);
                break;
            case 'MIXED_CONTENT':
                await this.processMixedContentMessages(messages, batchAnalysis);
                break;
            default:
                // Default: process each message individually but in sequence
                await this.processSequentialMessages(messages);
        }
    }

    /**
     * Analyze a batch of messages to determine the best processing strategy
     * @param {Array} messages - Array of message objects
     * @returns {Object} Analysis result with processing strategy
     */
    analyzeBatch(messages) {
        const analysis = {
            totalMessages: messages.length,
            textMessages: 0,
            imageMessages: 0,
            audioMessages: 0,
            documentMessages: 0,
            videoMessages: 0,
            stickerMessages: 0,
            hasMedia: false,
            isAllText: false,
            timeSpan: 0,
            strategy: 'SEQUENTIAL'
        };

        // Count message types
        messages.forEach(msg => {
            switch (msg.messageType) {
                case MESSAGE_TYPES.CONVERSATION:
                    analysis.textMessages++;
                    break;
                case MESSAGE_TYPES.IMAGE:
                    analysis.imageMessages++;
                    analysis.hasMedia = true;
                    break;
                case MESSAGE_TYPES.AUDIO:
                    analysis.audioMessages++;
                    analysis.hasMedia = true;
                    break;
                case MESSAGE_TYPES.DOCUMENT:
                    analysis.documentMessages++;
                    analysis.hasMedia = true;
                    break;
                case MESSAGE_TYPES.VIDEO:
                    analysis.videoMessages++;
                    analysis.hasMedia = true;
                    break;
                case MESSAGE_TYPES.STICKER:
                    analysis.stickerMessages++;
                    break;
            }
        });

        // Calculate time span using messageTimestamp (Unix timestamp in seconds)
        if (messages.length > 1) {
            const timestamps = messages
                .map(msg => msg.messageTimestamp || (Date.now() / 1000))
                .sort((a, b) => a - b);
            analysis.timeSpan = (timestamps[timestamps.length - 1] - timestamps[0]) * 1000; // Convert to milliseconds
        }

        // Determine processing strategy
        if (analysis.textMessages === messages.length && analysis.textMessages > 1) {
            // All text messages - combine them
            analysis.strategy = 'COMBINE_TEXT';
            analysis.isAllText = true;
        } else if (analysis.hasMedia && analysis.textMessages === 0) {
            // Only media messages - process sequentially
            analysis.strategy = 'SEQUENTIAL_MEDIA';
        } else if (analysis.hasMedia && analysis.textMessages > 0) {
            // Mixed content - special handling
            analysis.strategy = 'MIXED_CONTENT';
        }

        return analysis;
    }

    /**
     * Process multiple text messages by combining them
     * @param {Array} messages - Array of text message objects
     * @param {Object} analysis - Batch analysis
     */
    async processCombinedTextMessages(messages, analysis) {
        const userId = messages[0].key.remoteJid;
        
        // Combine all text messages with separators
        const combinedText = messages
            .map((msg, index) => {
                const content = this.extractMessageContent(msg);
                // Use messageTimestamp (Unix timestamp) if available, otherwise current time
                const timestamp = msg.messageTimestamp ? 
                    new Date(msg.messageTimestamp * 1000).toLocaleTimeString() : 
                    new Date().toLocaleTimeString();
                return `[${index + 1}] (${timestamp}): ${content}`;
            })
            .join('\n\n');

        this.logger.info(`🔤 Processing combined text for ${userId}:`, {
            messageCount: messages.length,
            combinedLength: combinedText.length
        });

        // Add the combined message to history as a single user input
        this.sessionService.addMessageToHistory(userId, 'user', combinedText);

        // Get conversation history for AI context
        const conversationHistory = this.sessionService.getConversationHistory(userId);

        // Calculate time span properly
        const timeSpanText = analysis.timeSpan && !isNaN(analysis.timeSpan) ? 
            `within ${Math.round(analysis.timeSpan / 1000)} seconds` : 
            'in quick succession';

        // Create a context-aware prompt for the AI
        const contextPrompt = `I received ${messages.length} messages from the user ${timeSpanText}. Here are all the messages:\n\n${combinedText}\n\nPlease provide a comprehensive response that addresses all their messages appropriately.`;

        // Process with AI
        const aiResponse = await this.aiService.processMessage(
            contextPrompt,
            conversationHistory,
            userId,
            { isBatch: true, batchSize: messages.length }
        );

        // Handle AI response (including human mode if requested)
        await this.handleAIResponse(userId, aiResponse, '[Combined Messages]');
    }

    /**
     * Process sequential media messages
     * @param {Array} messages - Array of media message objects
     * @param {Object} analysis - Batch analysis
     */
    async processSequentialMediaMessages(messages, analysis) {
        const userId = messages[0].key.remoteJid;
        
        this.logger.info(`🖼️ Processing sequential media for ${userId}:`, {
            images: analysis.imageMessages,
            audio: analysis.audioMessages,
            documents: analysis.documentMessages,
            videos: analysis.videoMessages
        });

        // Process each media message but provide context about the batch
        for (let i = 0; i < messages.length; i++) {
            const message = messages[i];
            const isLast = i === messages.length - 1;
            
            // Add batch context to the message processing
            const batchContext = {
                isBatch: true,
                batchSize: messages.length,
                currentIndex: i + 1,
                isLastInBatch: isLast,
                timeSpan: analysis.timeSpan
            };

            await this.processIndividualMessage(message, batchContext);
            
            // Small delay between media processing to avoid overwhelming
            if (!isLast) {
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }
    }

    /**
     * Process mixed content messages (text + media)
     * @param {Array} messages - Array of mixed message objects
     * @param {Object} analysis - Batch analysis
     */
    async processMixedContentMessages(messages, analysis) {
        const userId = messages[0].key.remoteJid;
        
        this.logger.info(`🔀 Processing mixed content for ${userId}:`, analysis);

        // Group messages by type while maintaining order
        const groupedMessages = this.groupMessagesByType(messages);
        
        // Process text messages first if any
        if (groupedMessages.text.length > 0) {
            await this.processCombinedTextMessages(groupedMessages.text, {
                ...analysis,
                totalMessages: groupedMessages.text.length
            });
        }

        // Then process media messages with context about the text
        for (const mediaMessage of groupedMessages.media) {
            const batchContext = {
                isBatch: true,
                hasPrecedingText: groupedMessages.text.length > 0,
                batchSize: messages.length,
                timeSpan: analysis.timeSpan
            };

            await this.processIndividualMessage(mediaMessage, batchContext);
            
            // Small delay between media processing
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
    }

    /**
     * Process messages sequentially (fallback method)
     * @param {Array} messages - Array of message objects
     */
    async processSequentialMessages(messages) {
        const userId = messages[0].key.remoteJid;
        
        this.logger.info(`⚡ Processing sequential messages for ${userId}`);

        for (let i = 0; i < messages.length; i++) {
            const message = messages[i];
            const batchContext = {
                isBatch: true,
                batchSize: messages.length,
                currentIndex: i + 1,
                isLastInBatch: i === messages.length - 1
            };

            await this.processIndividualMessage(message, batchContext);
            
            // Small delay between messages
            if (i < messages.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 500));
            }
        }
    }

    /**
     * Process an individual message with batch context
     * @param {Object} messageData - Message data
     * @param {Object} batchContext - Context about the batch
     */
    async processIndividualMessage(messageData, batchContext = {}) {
        const userId = messageData.key.remoteJid;
        
        try {
            // Add batch context to the message processing
            const enhancedMessageData = {
                ...messageData,
                batchContext
            };

            // Delegate to AI service for processing
            await this.aiService.processMessage(
                this.extractMessageContent(messageData),
                this.sessionService.getConversationHistory(userId),
                userId,
                { messageData: enhancedMessageData }
            );

        } catch (error) {
            this.logger.error(`Error processing individual message in batch:`, error, { userId });
        }
    }

    /**
     * Extract readable content from a message
     * @param {Object} messageData - Message data
     * @returns {string} Extracted content
     */
    extractMessageContent(messageData) {
        switch (messageData.messageType) {
            case MESSAGE_TYPES.CONVERSATION:
                return messageData.message.conversation;
            case MESSAGE_TYPES.IMAGE:
                return '[Image Message]';
            case MESSAGE_TYPES.AUDIO:
                return '[Audio Message]';
            case MESSAGE_TYPES.DOCUMENT:
                return `[Document: ${messageData.message.documentMessage?.fileName || 'Unknown'}]`;
            case MESSAGE_TYPES.VIDEO:
                return '[Video Message]';
            case MESSAGE_TYPES.STICKER:
                return '[Sticker Message]';
            default:
                return '[Unknown Message Type]';
        }
    }

    /**
     * Group messages by type (text vs media)
     * @param {Array} messages - Array of message objects
     * @returns {Object} Grouped messages
     */
    groupMessagesByType(messages) {
        const grouped = {
            text: [],
            media: []
        };

        messages.forEach(msg => {
            if (msg.messageType === MESSAGE_TYPES.CONVERSATION) {
                grouped.text.push(msg);
            } else {
                grouped.media.push(msg);
            }
        });

        return grouped;
    }

    /**
     * Handle AI response with human mode check
     * @param {string} userId - User ID
     * @param {Object} aiResponse - AI response object
     * @param {string} context - Context description
     */
    async handleAIResponse(userId, aiResponse, context = '') {
        try {
            // Check if AI wants to enable human mode
            if (aiResponse?.enableHumanMode) {
                this.logger.info(`AI triggered human mode for batch from ${userId}:`, { 
                    reason: aiResponse.reason,
                    context 
                });
                
                // Enable human mode
                const success = this.sessionService.enableHumanMode(userId, aiResponse.reason || 'Complex batch content detected');
                
                if (success) {
                    // Add system message to conversation history
                    this.sessionService.addSystemMessage(userId, `Human mode enabled: ${aiResponse.reason}`);
                    
                    // Send handover message
                    const handoverMessage = `🤝 **Transfer to Human Support**\n\n` +
                        `I've detected that your messages require personalized attention. ` +
                        `A member of our team will assist you shortly.\n\n` +
                        `**Reason**: ${aiResponse.reason}\n\n` +
                        `To reactivate automatic responses anytime, type: */resume*`;
                    
                    await WhatsAppUtils.sendMessage(this.whatsAppService, userId, handoverMessage);
                    
                    // Send empathy sticker if available
                    if (aiResponse.stickerUrl) {
                        await WhatsAppUtils.sendSticker(this.whatsAppService, userId, aiResponse.stickerUrl);
                    }
                }
                return;
            }

            const textToSend = aiResponse?.text || aiResponse || ERROR_MESSAGES.GENERIC;
            this.logger.info(`AI batch response for ${userId}: "${textToSend.substring(0, 50)}..."`);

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

            this.logger.info(`Batch response sent successfully to ${userId}`);
            return result;

        } catch (error) {
            this.logger.error('Error handling AI batch response:', error);
            
            // Send error message to user
            await WhatsAppUtils.sendMessage(
                this.whatsAppService, 
                userId, 
                ERROR_MESSAGES.GENERIC
            );
        }
    }
}
