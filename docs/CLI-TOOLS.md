# CLI Tools Documentation

The WhatsApp Bot Boilerplate includes several CLI tools to make setup and management easier.

## Available Commands

### Setup & Configuration
- `npm run setup` - Interactive setup wizard
- `npm run setup:interactive` - Same as above (alias)
- `npm run health` - Check system health & configuration
- `npm run status` - Check system health (alias)

### Development
- `npm run dev` - Start bot in development mode
- `npm start` - Start bot in production mode
- `npm test` - Run tests
- `npm run lint` - Check code style
- `npm run lint:fix` - Fix code style issues

### Redis Management
- `npm run redis:start` - Start Redis + Web UI with Docker
- `npm run redis:ui` - Start Redis Web UI only
- `npm run redis:stop` - Stop Redis containers

### Utilities
- `npm run help` - Show all available commands
- `npm run welcome` - Show welcome message

## Tool Details

### Interactive Setup (`npm run setup`)

The setup wizard will guide you through:

1. **Prerequisites Check** - Verifies Node.js version compatibility
2. **Evolution API Configuration** - WhatsApp API connection settings
3. **AI Provider Setup** - Choose and configure OpenAI, Anthropic, or Google AI
4. **Redis Configuration** - Message batching and session storage
5. **Admin Settings** - Bot owner and admin phone numbers
6. **Application Settings** - Server port, logging, session management
7. **File Generation** - Creates `.env`, `.env.example`, and directories

**Features:**
- ✅ Input validation for URLs, phone numbers, and required fields
- ✅ Smart defaults for common configurations
- ✅ Multiple AI provider support
- ✅ Secure credential handling (never logs sensitive data)
- ✅ Automatic directory creation

### Health Check (`npm run health`)

Comprehensive system health check that validates:

- **Files & Directories** - Required files and folders exist
- **Environment Variables** - All required and optional settings
- **AI Configuration** - API keys for different providers
- **Redis Connection** - Active connection test
- **Overall Status** - Summary with actionable next steps

**Output Examples:**
- ✅ Green checkmarks for healthy components
- ⚠️ Yellow warnings for optional missing features
- ❌ Red errors for critical issues

### Redis Management

**Start Redis with UI:**
```bash
npm run redis:start
```
- Starts Redis server on port 6379
- Starts Redis Commander web UI on port 8081
- Includes data persistence
- Health checks included

**Redis Web UI:**
- URL: http://localhost:8081
- Browse Redis data
- Monitor performance
- Execute Redis commands

**Stop Redis:**
```bash
npm run redis:stop
```

## Configuration Files Generated

### `.env` File
Complete environment configuration with all variables set based on wizard responses.

### `.env.example` File
Sanitized template with placeholder values for sharing/documentation.

### Directory Structure
```
project/
├── logs/          # Application logs
├── temp/          # Temporary files
├── uploads/       # File uploads
└── scripts/       # CLI tools
```

## Advanced Usage

### Custom Configuration
You can run the setup wizard multiple times to update configuration:
```bash
npm run setup  # Updates existing .env file
```

### Manual Configuration
Edit `.env` directly for quick changes:
```bash
# Edit environment variables
nano .env

# Verify changes
npm run health
```

### Docker Integration
The Redis setup integrates with Docker Compose:
```bash
# Custom Redis configuration
docker-compose up -d redis

# With monitoring
docker-compose up -d redis redis-commander
```

## Troubleshooting

### Common Issues

**Node.js Version Error:**
```
❌ Node.js v16.x.x detected. This project requires Node.js 18 or higher.
```
Solution: Upgrade Node.js to version 18 or higher.

**Redis Connection Failed:**
```
❌ Redis: Connection failed (Connection refused)
```
Solution: Start Redis with `npm run redis:start` or `redis-server`.

**Missing API Keys:**
```
⚠️ No AI API key configured - bot will use placeholder responses
```
Solution: Run `npm run setup` or manually add API keys to `.env`.

### Getting Help

1. **Show all commands:** `npm run help`
2. **Check system status:** `npm run health`
3. **Re-run setup:** `npm run setup`
4. **Check documentation:** `README.md` and `docs/` folder

## Script Files

All CLI tools are located in the `scripts/` directory:

- `scripts/setup.js` - Interactive setup wizard
- `scripts/health-check.js` - System health validation
- `scripts/help.js` - Command reference
- `scripts/welcome.js` - Welcome message

These scripts are self-contained and can be run directly with Node.js if needed.
