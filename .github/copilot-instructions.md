<!-- Use this file to provide workspace-specific custom instructions to Copilot. For more details, visit https://code.visualstudio.com/docs/copilot/copilot-customization#_use-a-githubcopilotinstructionsmd-file -->

# WhatsApp Bot Boilerplate - Copilot Instructions

This is a production-ready WhatsApp Bot Boilerplate project with the following architecture:

## Core Framework (Don't Modify)
- **Message Handling**: Multi-modal support (text, audio, images, documents, stickers)
- **Redis Batching**: Intelligent message batching for rapid sequences
- **WebSocket Integration**: Evolution API WebSocket with reconnection logic
- **Session Management**: User sessions with conversation history and human handover
- **Error Handling**: Comprehensive error handling with structured logging

## Business Logic (Customize Here)
- **AI Service**: Implement your AI logic in `src/business/ai/`
- **Tools**: Add custom tools in `src/business/tools/`
- **Prompts**: Define bot personality in `src/business/prompts/`

## Key Design Patterns
1. **Separation of Concerns**: Core framework is separate from business logic
2. **Plugin Architecture**: Easy to extend with new features
3. **Configuration-Driven**: All settings via environment variables
4. **Production-Ready**: Built-in monitoring, logging, and error handling

## When generating code:
- Keep core framework files unchanged unless specifically requested
- Focus business logic in the `src/business/` directory
- Use the established patterns for consistency
- Follow the existing error handling and logging approaches
- Maintain the separation between core infrastructure and business logic

## Architecture Notes:
- Redis is used for message batching and session storage
- WebSocket connection handles real-time message flow
- Session service manages conversation history and human handover states
- Message batch processor intelligently handles rapid message sequences
- WhatsApp service abstracts Evolution API interactions
