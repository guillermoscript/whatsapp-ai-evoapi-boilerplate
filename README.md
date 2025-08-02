# WhatsApp Bot Boilerplate

A production-ready WhatsApp Bot Boilerplate that abstracts all core infrastructure, allowing you to focus purely on your business logic and AI implementation.

## 🚀 Features

### Core Infrastructure (Ready to Use)
- **🔄 Multi-modal Message Handling**: Text, images, audio, documents, stickers, and more
- **⚡ Redis Batch Processing**: Intelligent message batching for rapid sequences
- **🔌 WebSocket Integration**: Real-time connection with Evolution API
- **👤 Session Management**: User sessions with conversation history
- **🤝 Human Handover**: Seamless transition to human agents
- **🛡️ Error Handling**: Comprehensive error handling and recovery
- **📊 Structured Logging**: Winston-based logging with multiple transports
- **💚 Health Monitoring**: Built-in health checks and monitoring
- **⚙️ Admin Commands**: Administrative controls and debugging tools

### Business Logic (Customize Here)
- **🧠 AI Service**: Pluggable AI logic with OpenAI/Claude/local LLM support
- **🔧 Tools System**: Extensible tools for external integrations
- **💬 Prompts Management**: Centralized prompt and personality management
- **⚙️ Configuration**: Environment-based configuration management

## 📋 Prerequisites

- **Node.js 18+** and npm
- **Redis server** (local or Docker)
- **Evolution API instance** (deployed)
- **WhatsApp Business API** access

## 🛠️ Quick Start

### 1. Clone and Install
```bash
git clone <your-repo>
cd whatsapp-bot-boilerplate
npm install
```

### 2. Interactive Setup (Recommended)
```bash
npm run setup
```
This launches a CLI wizard that will:
- ✅ Check Node.js version compatibility
- 🔧 Configure Evolution API connection
- 🧠 Set up your AI provider (OpenAI/Claude/Gemini)
- 🔄 Configure Redis for message batching
- 👤 Set up admin users and notifications
- ⚙️ Configure application settings
- 📁 Create necessary directories and files

### 3. Manual Setup (Alternative)
If you prefer manual configuration:
```bash
cp .env.example .env
# Edit .env with your credentials
```

See the complete configuration in the [Environment Variables](#-environment-variables) section below.

### 4. Start Redis
```bash
# Option 1: Docker Compose (Recommended - includes Redis UI)
npm run redis:start

# Option 2: Docker only
docker run -d --name redis -p 6379:6379 redis:alpine

# Option 3: Local Redis
redis-server
```

### 5. Run the Bot
```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start
```

## 📁 Project Structure

```
src/
├── main.js                    # 🚀 Application entry point
├── config/
│   └── constants.js           # ⚙️ Configuration constants
├── core/                      # 🏗️ Core framework (don't modify)
│   ├── services/
│   │   ├── whatsapp.service.js        # 📱 WhatsApp API integration
│   │   ├── session.service.js         # 👤 User session management
│   │   ├── redis.service.js           # 🔄 Redis operations & batching
│   │   ├── message-handler.service.js # 📨 Message routing & handling
│   │   ├── message-batch-processor.service.js # ⚡ Batch processing logic
│   │   └── state-manager.service.js   # 📊 Application state management
│   └── utils/
│       ├── logger.js          # 📝 Structured logging
│       └── whatsapp.utils.js  # 🛠️ WhatsApp helper functions
└── business/                  # 🧠 Business logic (customize here)
    ├── ai/
    │   └── ai.service.js      # 🤖 Your AI logic implementation
    ├── tools/
    │   └── tools.service.js   # 🔧 External integrations & tools
    ├── prompts/
    │   └── prompts.service.js # 💬 Bot personality & templates
    └── index.js               # 📦 Business logic exports
```

## 🎯 Customizing Your Bot

### 1. AI Logic (`src/business/ai/ai.service.js`)

This is where you implement your main bot intelligence:

```javascript
async _generateResponse({ messages, batchAnalysis, conversationHistory, session, context }) {
  // 🧠 Your AI logic here
  
  // Example: OpenAI integration
  const response = await openai.chat.completions.create({
    model: 'gpt-4',
    messages: [
      { role: 'system', content: this.getSystemPrompt() },
      ...this.formatConversationHistory(conversationHistory),
      { role: 'user', content: this.formatMessages(messages) }
    ]
  });
  
  return {
    type: 'text',
    content: response.choices[0].message.content,
    options: { typing: true, delay: 1000 }
  };
}
```

### 2. Custom Tools (`src/business/tools/tools.service.js`)

Add tools to extend bot capabilities:

```javascript
// Example: Weather tool
this.registerTool({
  name: 'get_weather',
  description: 'Get weather information for a location',
  category: 'utility',
  parameters: {
    location: { type: 'string', required: true, description: 'City name' }
  },
  execute: async (params, context) => {
    const response = await fetch(`https://api.weather.com/v1/current?key=${API_KEY}&q=${params.location}`);
    const data = await response.json();
    
    return {
      success: true,
      weather: {
        location: data.location.name,
        temperature: data.current.temp_c,
        condition: data.current.condition.text
      }
    };
  }
});
```

### 3. Bot Personality (`src/business/prompts/prompts.service.js`)

Customize your bot's personality and responses:

```javascript
this.prompts.system = {
  base: `You are a helpful customer service assistant for [Your Company].
  
Your role is to:
- Help customers with their questions
- Provide accurate information about products/services
- Escalate complex issues to human agents
- Maintain a friendly and professional tone`,

  personality: `PERSONALITY TRAITS:
- Professional yet approachable
- Patient and understanding
- Knowledgeable about company products
- Proactive in offering help`,

  // ... more personality configuration
};
```

## 🔄 Message Flow

Understanding how messages flow through the system:

1. **📨 WebSocket Receives Message** → Raw message from Evolution API
2. **⚡ Message Batching (Redis)** → Groups rapid messages (2-second window)
3. **👤 Session Management** → Retrieves/creates user session & history
4. **📋 Message Processing** → Routes based on message type & admin commands
5. **🧠 AI Processing** → Batch analysis, context preparation, AI response generation
6. **📤 Response Delivery** → Format & send response through WhatsApp

## 📊 Monitoring & Health Checks

### Health Check Endpoints
```bash
# Basic status
curl http://localhost:3000/

# Detailed health check
curl http://localhost:3000/health

# Redis statistics
curl http://localhost:3000/redis/stats
```

### Admin Commands (WhatsApp)
Send these commands to your bot from the admin number:

- `/status` - Get bot status and statistics
- `/health` - Get detailed health check results
- `/sessions` - List active user sessions
- `/clear [userId]` - Clear specific user session
- `/restart` - Restart bot services

## 🔧 Development Tools

### VS Code Tasks
The project includes pre-configured VS Code tasks:

- **Ctrl+Shift+P** → `Tasks: Run Task`
  - `Start Bot (Development)` - Run with auto-reload
  - `Start Bot (Production)` - Production mode
  - `Setup Environment` - Run setup script
  - `Start Redis (Docker)` - Start Redis container
  - `Docker Compose Up` - Start full stack
  - `Run Tests` - Execute test suite
  - `Health Check` - Check bot status

### Scripts
```bash
# Development with auto-reload
npm run dev

# Production mode
npm start

# Run tests
npm test

# Lint code
npm run lint

# Format code
npm run format

# Setup environment
node scripts/setup.js
```

## 🐳 Docker Deployment

### Quick Docker Setup
```bash
# Start everything (bot + redis + optional redis UI)
docker-compose up -d

# Check logs
docker-compose logs -f whatsapp-bot

# Stop everything
docker-compose down
```

### Production Docker
```bash
# Build image
docker build -t whatsapp-bot .

# Run container
docker run -d \
  --name whatsapp-bot \
  -p 3000:3000 \
  --env-file .env \
  whatsapp-bot
```

## ⚡ Built-in Tools

The boilerplate comes with several pre-built tools:

### 🛒 E-commerce Tools
- **Price Search**: Find product prices across stores
- **Price Alerts**: Set up price monitoring
- **Store Locator**: Find nearby physical stores

### 🤖 AI Tools  
- **Image Analysis**: Analyze product images
- **Text Processing**: Extract information from text
- **Intent Detection**: Understand user intentions

### 🔧 Utility Tools
- **Weather**: Get weather information
- **Translations**: Multi-language support
- **Calculations**: Basic math operations

## 🛡️ Error Handling

The system includes comprehensive error handling:

### Circuit Breaker Pattern
- Prevents cascading failures
- Opens after 5 consecutive failures
- Half-open state for recovery testing

### Retry Logic
- Automatic retry with exponential backoff
- 3 retry attempts by default
- Jitter to prevent thundering herd

### Graceful Degradation
- Redis failure → In-memory session fallback
- AI failure → Pre-defined responses
- WhatsApp failure → Message queuing for retry

## 📈 Scaling Considerations

### Horizontal Scaling
- Use Redis for session sharing across instances
- Load balance WebSocket connections
- Implement message queues for high throughput

### Performance Optimization
- Optimize message batch sizes (`BATCH_WINDOW_MS`, `BATCH_MAX_SIZE`)
- Use Redis connection pooling
- Monitor memory usage and implement cleanup

## 🧪 Testing

```bash
# Run all tests
npm test

# Run specific test suites
npm run test:unit        # Unit tests
npm run test:integration # Integration tests
npm run test:e2e         # End-to-end tests

# Run with coverage
npm run test:coverage

# Watch mode for development
npm run test:watch
```

## 🔐 Security Best Practices

- ✅ Environment variables for sensitive data
- ✅ Input validation and sanitization
- ✅ Rate limiting (configurable)
- ✅ Secure WebSocket connections
- ✅ Admin command authentication
- ✅ Error message sanitization

## 🌍 Environment Variables

Complete `.env` configuration:

```env
# Server Configuration
PORT=3000
NODE_ENV=production

# Evolution API
EVOLUTION_API_URL=https://your-evolution-api.com
EVOLUTION_API_KEY=your-api-key
EVOLUTION_INSTANCE_NAME=your-instance

# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0

# AI Configuration
AI_MODEL_NAME=gpt-4
AI_MAX_TOKENS=1000
AI_TEMPERATURE=0.7
OPENAI_API_KEY=your-openai-key

# Admin Configuration
ADMIN_PHONE=5511999999999
ADMIN_ENABLE_COMMANDS=true

# Session Configuration
SESSION_TIMEOUT=1800000
SESSION_CLEANUP_INTERVAL=300000

# Message Batch Configuration
BATCH_WINDOW_MS=2000
BATCH_MAX_SIZE=10
BATCH_PROCESS_DELAY=1000

# Logging Configuration
LOG_LEVEL=info
LOG_FORMAT=combined
LOG_MAX_SIZE=10m
LOG_MAX_FILES=5
```

## 🎯 Example Use Cases

This boilerplate can be quickly adapted for:

- **🛒 E-commerce**: Product search, price comparison, order tracking
- **🎧 Customer Support**: FAQ handling, ticket creation, human handover
- **📰 Content Delivery**: News, weather, sports updates
- **📅 Booking Systems**: Restaurant reservations, appointment scheduling
- **🎓 Educational**: Quizzes, course information, learning assistance
- **🎮 Gaming**: Game stats, leaderboards, tournaments
- **🏪 Local Business**: Store hours, promotions, customer service
- **💰 Financial**: Account balance, transactions, payment reminders

## 🆘 Troubleshooting

### Common Issues

**1. Redis Connection Failed**
```bash
# Check Redis status
redis-cli ping

# Start Redis with Docker
docker run -d --name redis -p 6379:6379 redis:alpine
```

**2. WebSocket Connection Issues**
- ✅ Check Evolution API status
- ✅ Verify API credentials in `.env`
- ✅ Ensure network connectivity
- ✅ Check firewall settings

**3. Message Delivery Failures**
- ✅ Verify WhatsApp instance status
- ✅ Check phone number format
- ✅ Ensure message content compliance

**4. High Memory Usage**
- ✅ Monitor session cleanup intervals
- ✅ Check for memory leaks in AI logic
- ✅ Optimize conversation history size

### Debug Mode
```bash
# Enable debug logging
LOG_LEVEL=debug npm run dev

# Check application logs
tail -f logs/combined.log

# Monitor Redis operations
redis-cli monitor
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines
- Follow existing code style (ESLint configuration)
- Write tests for new features
- Update documentation
- Keep business logic separate from core framework

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Evolution API](https://github.com/EvolutionAPI/evolution-api) - WhatsApp Web API
- [Socket.IO](https://socket.io/) - Real-time communication
- [Redis](https://redis.io/) - In-memory data structure store
- [Winston](https://github.com/winstonjs/winston) - Logging library
- [Express.js](https://expressjs.com/) - Web framework

## 📧 Support

- **📚 Documentation**: Check the `/docs` folder for detailed guides
- **🐛 Issues**: Open an issue on GitHub for bugs or feature requests
- **💬 Community**: Join our Discord/Slack for community support
- **📧 Email**: support@example.com

---

**🚀 Built with ❤️ for the WhatsApp Bot community**

> Ready to build your next WhatsApp bot? Start customizing the business logic in `src/business/` and let the framework handle the rest!
