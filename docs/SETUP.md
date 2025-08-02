# Quick Setup Guide

The WhatsApp Bot Boilerplate includes an interactive CLI setup tool that makes configuration fast and easy.

## 🚀 Quick Start

Instead of manually editing configuration files, simply run:

```bash
npm run setup
```

This will launch an interactive CLI that will:

1. **Check prerequisites** - Verify Node.js version
2. **Configure Evolution API** - Set up WhatsApp connection
3. **Configure AI Provider** - Choose and configure your AI service (OpenAI, Anthropic, Google)
4. **Configure Redis** - Set up message batching and session storage
5. **Configure Admin Settings** - Set up admin users and notifications
6. **Configure Application** - Set ports, logging, and other settings
7. **Generate files** - Create `.env`, `.env.example`, and necessary directories

## 🎯 What You'll Need

Before running the setup, have these ready:

### Required
- **Evolution API Key** - From your Evolution API instance
- **Evolution Instance Name** - Your WhatsApp instance name

### Optional (but recommended)
- **AI API Key** - Choose one:
  - OpenAI API key for GPT models
  - Anthropic API key for Claude models  
  - Google AI API key for Gemini models
- **Admin Phone Numbers** - Your WhatsApp number(s) with country code

## 🔧 Manual Setup

If you prefer manual setup, copy `.env.example` to `.env` and edit the values:

```bash
cp .env.example .env
# Edit .env with your configuration
```

## 🐳 Redis Setup

The setup script will help configure Redis, but you'll need to start it:

### Option 1: Docker (Recommended)
```bash
npm run redis:start    # Start Redis + Redis Commander UI
npm run redis:ui       # Start Redis web UI only
npm run redis:stop     # Stop Redis
```

### Option 2: Docker Command
```bash
docker run -d --name redis -p 6379:6379 redis:alpine
```

### Option 3: Local Redis
```bash
redis-server
```

## 🎮 Available Commands

After setup, these npm scripts are available:

```bash
npm run dev             # Start bot in development mode
npm start              # Start bot in production mode
npm run setup          # Run interactive setup again
npm run redis:start    # Start Redis with Docker Compose
npm run redis:ui       # Start Redis web interface
npm run redis:stop     # Stop Redis
npm run lint           # Check code style
npm test               # Run tests (when implemented)
```

## 🔍 Verification

After setup, verify your configuration:

1. Check the generated `.env` file
2. Start Redis: `npm run redis:start`
3. Start the bot: `npm run dev`
4. Look for "✅ All services initialized successfully" in the logs

## 🆘 Troubleshooting

### Setup Issues
- **Node.js version**: Requires Node.js 18+
- **Permission errors**: Run with appropriate permissions
- **Network issues**: Check firewall and proxy settings

### Redis Issues
- **Connection refused**: Make sure Redis is running
- **Port conflicts**: Change Redis port in docker-compose.yml if needed

### AI Issues
- **Invalid API key**: Double-check your API key format
- **Rate limits**: Check your AI provider's usage limits
- **Model not found**: Verify the model name is correct for your provider

## 📞 Getting Help

- Check the main README.md for detailed documentation
- Review the logs in the `logs/` directory
- Check the Evolution API documentation for connection issues
- Verify your AI provider's documentation for API key setup
