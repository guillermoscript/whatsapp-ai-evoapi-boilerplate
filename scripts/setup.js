#!/usr/bin/env node

import readline from 'readline';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import chalk from 'chalk';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..');

// ASCII Art Logo
const logo = `
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║   🚀 WhatsApp Bot Boilerplate - Quick Setup                 ║
║                                                              ║
║   Production-ready bot with Redis batching, session         ║
║   management, and multi-modal support                       ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
`;

console.log(chalk.cyan(logo));

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Configuration template
const config = {
  // Evolution API
  EVOAPI_BASE_URL: '',
  EVOAPI_API_KEY: '',
  EVOAPI_INSTANCE_NAME: '',
  EVOAPI_WEBSOCKET_URL: '',
  
  // AI Configuration
  AI_PROVIDER: '',
  OPENAI_API_KEY: '',
  ANTHROPIC_API_KEY: '',
  GOOGLE_AI_API_KEY: '',
  AI_MODEL_NAME: '',
  AI_MAX_TOKENS: '1000',
  AI_TEMPERATURE: '0.7',
  
  // Redis
  REDIS_HOST: 'localhost',
  REDIS_PORT: '6379',
  REDIS_PASSWORD: '',
  REDIS_DB: '0',
  
  // Admin
  ADMIN_PHONES: '',
  BOT_OWNER_PHONE: '',
  ENABLE_ADMIN_NOTIFICATIONS: 'true',
  
  // Server
  PORT: '3000',
  NODE_ENV: 'development',
  LOG_LEVEL: 'info',
  
  // Session & Batching
  SESSION_TIMEOUT: '86400000',
  MAX_CONVERSATION_HISTORY: '20',
  MESSAGE_BATCH_TIMEOUT: '3000',
  MAX_BATCH_SIZE: '5'
};

function askQuestion(question, defaultValue = '') {
  return new Promise((resolve) => {
    const prompt = defaultValue 
      ? `${question} ${chalk.gray(`[${defaultValue}]`)}: `
      : `${question}: `;
    
    rl.question(prompt, (answer) => {
      resolve(answer.trim() || defaultValue);
    });
  });
}

function askChoice(question, choices, defaultChoice = choices[0]) {
  return new Promise((resolve) => {
    const choicesStr = choices.map((choice, index) => 
      `${index + 1}. ${choice}`
    ).join('\n  ');
    
    const prompt = `${question}\n  ${choicesStr}\n${chalk.gray(`[${defaultChoice}]`)}: `;
    
    rl.question(prompt, (answer) => {
      const numAnswer = parseInt(answer.trim());
      if (numAnswer >= 1 && numAnswer <= choices.length) {
        resolve(choices[numAnswer - 1]);
      } else if (answer.trim() === '') {
        resolve(defaultChoice);
      } else {
        console.log(chalk.red('Invalid choice. Please try again.'));
        resolve(askChoice(question, choices, defaultChoice));
      }
    });
  });
}

function validateRequired(value, fieldName) {
  if (!value || value.trim() === '') {
    console.log(chalk.red(`❌ ${fieldName} is required!`));
    return false;
  }
  return true;
}

function validateUrl(url, fieldName) {
  if (!url) return true; // Optional field
  
  try {
    new URL(url);
    return true;
  } catch {
    console.log(chalk.yellow(`⚠️  ${fieldName} doesn't appear to be a valid URL`));
    return true; // Allow to continue but warn
  }
}

function validatePhone(phone, fieldName) {
  if (!phone) return true; // Optional field
  
  const phoneRegex = /^\d{10,15}$/;
  if (!phoneRegex.test(phone.replace(/\D/g, ''))) {
    console.log(chalk.yellow(`⚠️  ${fieldName} should contain 10-15 digits`));
    return true; // Allow to continue but warn
  }
  return true;
}

async function setupEvolutionAPI() {
  console.log(chalk.blue('\n📱 Evolution API Configuration'));
  console.log(chalk.gray('The Evolution API is used to connect to WhatsApp Business API'));
  
  config.EVOAPI_BASE_URL = await askQuestion(
    'Evolution API Base URL (e.g., https://api.evolution.com)', 
    'https://api.evolution.com'
  );
  validateUrl(config.EVOAPI_BASE_URL, 'Evolution API Base URL');
  
  config.EVOAPI_API_KEY = await askQuestion('Evolution API Key (required)');
  while (!validateRequired(config.EVOAPI_API_KEY, 'Evolution API Key')) {
    config.EVOAPI_API_KEY = await askQuestion('Evolution API Key (required)');
  }
  
  config.EVOAPI_INSTANCE_NAME = await askQuestion('Evolution Instance Name (required)');
  while (!validateRequired(config.EVOAPI_INSTANCE_NAME, 'Evolution Instance Name')) {
    config.EVOAPI_INSTANCE_NAME = await askQuestion('Evolution Instance Name (required)');
  }
  
  config.EVOAPI_WEBSOCKET_URL = await askQuestion(
    'Evolution WebSocket URL (optional)',
    config.EVOAPI_BASE_URL.replace('http', 'ws')
  );
}

async function setupAI() {
  console.log(chalk.blue('\n🧠 AI Configuration'));
  console.log(chalk.gray('Choose your AI provider and configure the API key'));
  
  const aiProviders = ['OpenAI (GPT-4, GPT-3.5)', 'Anthropic (Claude)', 'Google (Gemini)', 'Skip AI Setup'];
  config.AI_PROVIDER = await askChoice('Select AI Provider', aiProviders);
  
  if (config.AI_PROVIDER === 'Skip AI Setup') {
    console.log(chalk.yellow('⚠️  AI setup skipped. You can configure it later in the .env file'));
    return;
  }
  
  if (config.AI_PROVIDER.includes('OpenAI')) {
    config.AI_PROVIDER = 'openai';
    config.OPENAI_API_KEY = await askQuestion('OpenAI API Key (required)');
    while (!validateRequired(config.OPENAI_API_KEY, 'OpenAI API Key')) {
      config.OPENAI_API_KEY = await askQuestion('OpenAI API Key (required)');
    }
    
    const models = ['gpt-4', 'gpt-4-turbo', 'gpt-3.5-turbo'];
    config.AI_MODEL_NAME = await askChoice('Select OpenAI Model', models, 'gpt-4');
    
  } else if (config.AI_PROVIDER.includes('Anthropic')) {
    config.AI_PROVIDER = 'anthropic';
    config.ANTHROPIC_API_KEY = await askQuestion('Anthropic API Key (required)');
    while (!validateRequired(config.ANTHROPIC_API_KEY, 'Anthropic API Key')) {
      config.ANTHROPIC_API_KEY = await askQuestion('Anthropic API Key (required)');
    }
    
    const models = ['claude-3-5-sonnet-20241022', 'claude-3-haiku-20240307', 'claude-3-opus-20240229'];
    config.AI_MODEL_NAME = await askChoice('Select Claude Model', models, 'claude-3-5-sonnet-20241022');
    
  } else if (config.AI_PROVIDER.includes('Google')) {
    config.AI_PROVIDER = 'google';
    config.GOOGLE_AI_API_KEY = await askQuestion('Google AI API Key (required)');
    while (!validateRequired(config.GOOGLE_AI_API_KEY, 'Google AI API Key')) {
      config.GOOGLE_AI_API_KEY = await askQuestion('Google AI API Key (required)');
    }
    
    const models = ['gemini-1.5-pro', 'gemini-1.5-flash', 'gemini-pro'];
    config.AI_MODEL_NAME = await askChoice('Select Gemini Model', models, 'gemini-1.5-pro');
  }
  
  // AI Parameters
  config.AI_MAX_TOKENS = await askQuestion('Max tokens per response', '1000');
  config.AI_TEMPERATURE = await askQuestion('AI Temperature (0.0-1.0)', '0.7');
}

async function setupRedis() {
  console.log(chalk.blue('\n🔄 Redis Configuration'));
  console.log(chalk.gray('Redis is used for message batching and session storage'));
  
  const redisOptions = ['Local Redis (localhost:6379)', 'Custom Redis Server', 'Skip Redis Setup'];
  const choice = await askChoice('Redis Setup', redisOptions);
  
  if (choice === 'Skip Redis Setup') {
    console.log(chalk.yellow('⚠️  Redis setup skipped. You can configure it later in the .env file'));
    return;
  }
  
  if (choice === 'Custom Redis Server') {
    config.REDIS_HOST = await askQuestion('Redis Host', 'localhost');
    config.REDIS_PORT = await askQuestion('Redis Port', '6379');
    config.REDIS_PASSWORD = await askQuestion('Redis Password (optional)');
    config.REDIS_DB = await askQuestion('Redis Database Number', '0');
  }
  
  // Batching configuration
  config.MESSAGE_BATCH_TIMEOUT = await askQuestion(
    'Message batch timeout (ms)', 
    '3000'
  );
  config.MAX_BATCH_SIZE = await askQuestion(
    'Maximum messages per batch', 
    '5'
  );
}

async function setupAdmin() {
  console.log(chalk.blue('\n👤 Admin Configuration'));
  console.log(chalk.gray('Configure admin users and bot owner'));
  
  config.BOT_OWNER_PHONE = await askQuestion(
    'Bot Owner Phone (with country code, e.g., 5511999999999)'
  );
  validatePhone(config.BOT_OWNER_PHONE, 'Bot Owner Phone');
  
  config.ADMIN_PHONES = await askQuestion(
    'Admin Phones (comma-separated, with country codes)'
  );
  
  const enableNotifications = await askChoice(
    'Enable admin notifications?', 
    ['Yes', 'No'], 
    'Yes'
  );
  config.ENABLE_ADMIN_NOTIFICATIONS = enableNotifications === 'Yes' ? 'true' : 'false';
}

async function setupApplication() {
  console.log(chalk.blue('\n⚙️  Application Configuration'));
  
  config.PORT = await askQuestion('Server Port', '3000');
  
  const environments = ['development', 'production'];
  config.NODE_ENV = await askChoice('Environment', environments, 'development');
  
  const logLevels = ['debug', 'info', 'warn', 'error'];
  config.LOG_LEVEL = await askChoice('Log Level', logLevels, 'info');
  
  // Session configuration
  config.SESSION_TIMEOUT = await askQuestion(
    'Session timeout (ms)', 
    '86400000'
  ); // 24 hours
  
  config.MAX_CONVERSATION_HISTORY = await askQuestion(
    'Max conversation history length', 
    '20'
  );
}

function generateEnvFile() {
  const envPath = path.join(projectRoot, '.env');
  const envExamplePath = path.join(projectRoot, '.env.example');
  
  let envContent = `# WhatsApp Bot Boilerplate Configuration
# Generated by setup script on ${new Date().toISOString()}

# Evolution API Configuration
EVOAPI_BASE_URL=${config.EVOAPI_BASE_URL}
EVOAPI_API_KEY=${config.EVOAPI_API_KEY}
EVOAPI_INSTANCE_NAME=${config.EVOAPI_INSTANCE_NAME}
EVOAPI_WEBSOCKET_URL=${config.EVOAPI_WEBSOCKET_URL}

# AI Configuration
AI_PROVIDER=${config.AI_PROVIDER}
AI_MODEL_NAME=${config.AI_MODEL_NAME}
AI_MAX_TOKENS=${config.AI_MAX_TOKENS}
AI_TEMPERATURE=${config.AI_TEMPERATURE}
OPENAI_API_KEY=${config.OPENAI_API_KEY}
ANTHROPIC_API_KEY=${config.ANTHROPIC_API_KEY}
GOOGLE_AI_API_KEY=${config.GOOGLE_AI_API_KEY}

# Redis Configuration
REDIS_HOST=${config.REDIS_HOST}
REDIS_PORT=${config.REDIS_PORT}
REDIS_PASSWORD=${config.REDIS_PASSWORD}
REDIS_DB=${config.REDIS_DB}

# Message Batching
MESSAGE_BATCH_TIMEOUT=${config.MESSAGE_BATCH_TIMEOUT}
MAX_BATCH_SIZE=${config.MAX_BATCH_SIZE}

# Admin Configuration
BOT_OWNER_PHONE=${config.BOT_OWNER_PHONE}
ADMIN_PHONES=${config.ADMIN_PHONES}
ENABLE_ADMIN_NOTIFICATIONS=${config.ENABLE_ADMIN_NOTIFICATIONS}

# Session Configuration
SESSION_TIMEOUT=${config.SESSION_TIMEOUT}
MAX_CONVERSATION_HISTORY=${config.MAX_CONVERSATION_HISTORY}

# Application Configuration
PORT=${config.PORT}
NODE_ENV=${config.NODE_ENV}
LOG_LEVEL=${config.LOG_LEVEL}

# Optional: Redis Connection Settings
REDIS_CONNECT_TIMEOUT=30000
REDIS_COMMAND_TIMEOUT=10000
REDIS_RETRY_DELAY=100
REDIS_MAX_RETRIES=5

# Optional: Rate Limiting
RATE_LIMIT_WINDOW=60000
RATE_LIMIT_MAX_REQUESTS=100

# Optional: CORS
ENABLE_CORS=true
`;

  // Write .env file
  fs.writeFileSync(envPath, envContent);
  
  // Create .env.example (sanitized version)
  const envExampleContent = envContent
    .replace(/EVOAPI_API_KEY=.*/g, 'EVOAPI_API_KEY=your-evolution-api-key')
    .replace(/OPENAI_API_KEY=.*/g, 'OPENAI_API_KEY=your-openai-api-key')
    .replace(/ANTHROPIC_API_KEY=.*/g, 'ANTHROPIC_API_KEY=your-anthropic-api-key')
    .replace(/GOOGLE_AI_API_KEY=.*/g, 'GOOGLE_AI_API_KEY=your-google-ai-api-key')
    .replace(/REDIS_PASSWORD=.*/g, 'REDIS_PASSWORD=your-redis-password')
    .replace(/BOT_OWNER_PHONE=.*/g, 'BOT_OWNER_PHONE=5511999999999')
    .replace(/ADMIN_PHONES=.*/g, 'ADMIN_PHONES=5511999999999,5511888888888');
  
  fs.writeFileSync(envExamplePath, envExampleContent);
  
  console.log(chalk.green(`✅ Environment files created:`));
  console.log(chalk.gray(`   • ${envPath}`));
  console.log(chalk.gray(`   • ${envExamplePath}`));
}

function createDirectories() {
  const directories = [
    path.join(projectRoot, 'logs'),
    path.join(projectRoot, 'temp'),
    path.join(projectRoot, 'uploads')
  ];
  
  directories.forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      console.log(chalk.green(`✅ Created directory: ${path.relative(projectRoot, dir)}`));
    }
  });
}

function checkNodeVersion() {
  const nodeVersion = process.version;
  const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0]);
  
  if (majorVersion < 18) {
    console.log(chalk.red(`❌ Node.js ${nodeVersion} detected. This project requires Node.js 18 or higher.`));
    console.log(chalk.yellow('Please upgrade Node.js and run setup again.'));
    process.exit(1);
  }
  
  console.log(chalk.green(`✅ Node.js ${nodeVersion} is supported`));
}

function displaySummary() {
  console.log(chalk.blue('\n📋 Setup Summary'));
  console.log(chalk.gray('═'.repeat(60)));
  
  console.log(chalk.white('Evolution API:'));
  console.log(`  • Base URL: ${config.EVOAPI_BASE_URL}`);
  console.log(`  • Instance: ${config.EVOAPI_INSTANCE_NAME}`);
  console.log(`  • API Key: ${config.EVOAPI_API_KEY ? '✅ Configured' : '❌ Missing'}`);
  
  console.log(chalk.white('\nAI Configuration:'));
  console.log(`  • Provider: ${config.AI_PROVIDER || 'Not configured'}`);
  console.log(`  • Model: ${config.AI_MODEL_NAME || 'Not specified'}`);
  console.log(`  • API Key: ${(config.OPENAI_API_KEY || config.ANTHROPIC_API_KEY || config.GOOGLE_AI_API_KEY) ? '✅ Configured' : '❌ Missing'}`);
  
  console.log(chalk.white('\nRedis:'));
  console.log(`  • Host: ${config.REDIS_HOST}:${config.REDIS_PORT}`);
  console.log(`  • Database: ${config.REDIS_DB}`);
  
  console.log(chalk.white('\nAdmin:'));
  console.log(`  • Owner: ${config.BOT_OWNER_PHONE || 'Not configured'}`);
  console.log(`  • Notifications: ${config.ENABLE_ADMIN_NOTIFICATIONS}`);
  
  console.log(chalk.gray('═'.repeat(60)));
}

function displayNextSteps() {
  console.log(chalk.green('\n🎉 Setup Complete!'));
  console.log(chalk.blue('\n📝 Next Steps:'));
  
  console.log(chalk.white('\n1. Start Redis (choose one option):'));
  console.log(chalk.gray('   • Docker: ') + chalk.cyan('docker run -d --name redis -p 6379:6379 redis:alpine'));
  console.log(chalk.gray('   • Local: ') + chalk.cyan('redis-server'));
  console.log(chalk.gray('   • Docker Compose: ') + chalk.cyan('docker-compose up -d'));
  
  console.log(chalk.white('\n2. Install dependencies (if not done):'));
  console.log(chalk.cyan('   npm install'));
  
  console.log(chalk.white('\n3. Start the bot:'));
  console.log(chalk.cyan('   npm run dev    ') + chalk.gray('# Development mode'));
  console.log(chalk.cyan('   npm start      ') + chalk.gray('# Production mode'));
  
  console.log(chalk.white('\n4. Customize your bot:'));
  console.log(chalk.gray('   • AI Logic: ') + chalk.cyan('src/business/ai/ai.service.js'));
  console.log(chalk.gray('   • Tools: ') + chalk.cyan('src/business/tools/tools.service.js'));
  console.log(chalk.gray('   • Prompts: ') + chalk.cyan('src/business/prompts/prompts.service.js'));
  
  console.log(chalk.white('\n5. Monitor logs:'));
  console.log(chalk.cyan('   tail -f logs/app.log'));
  
  if (!config.OPENAI_API_KEY && !config.ANTHROPIC_API_KEY && !config.GOOGLE_AI_API_KEY) {
    console.log(chalk.yellow('\n⚠️  Don\'t forget to configure your AI API key in the .env file!'));
  }
  
  console.log(chalk.blue('\n📚 Documentation:'));
  console.log(chalk.gray('   • README.md for detailed setup instructions'));
  console.log(chalk.gray('   • docs/ folder for advanced configuration'));
  
  console.log(chalk.green('\n✨ Happy coding!'));
}

async function main() {
  try {
    console.log(chalk.blue('Starting WhatsApp Bot setup...\n'));
    
    // Pre-flight checks
    checkNodeVersion();
    
    // Configuration steps
    await setupEvolutionAPI();
    await setupAI();
    await setupRedis();
    await setupAdmin();
    await setupApplication();
    
    // Generate files and directories
    console.log(chalk.blue('\n🔧 Generating configuration files...'));
    generateEnvFile();
    createDirectories();
    
    // Summary and next steps
    displaySummary();
    displayNextSteps();
    
  } catch (error) {
    console.error(chalk.red('\n❌ Setup failed:'), error.message);
    console.log(chalk.yellow('Please check the error above and try again.'));
    process.exit(1);
  } finally {
    rl.close();
  }
}

// Handle CTRL+C
rl.on('SIGINT', () => {
  console.log(chalk.yellow('\n\n⚠️  Setup cancelled by user'));
  process.exit(0);
});

// Run the setup
main().catch(error => {
  console.error(chalk.red('Unexpected error:'), error);
  process.exit(1);
});
