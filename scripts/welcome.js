#!/usr/bin/env node

import chalk from 'chalk';

const welcome = `
${chalk.cyan('🎉 Welcome to WhatsApp Bot Boilerplate!')}

${chalk.blue('This is a production-ready WhatsApp bot framework with:')}
• 🔄 Intelligent message batching with Redis
• 🧠 AI integration (OpenAI, Claude, Gemini)
• 👤 Session management with conversation history
• 🤝 Human handover capabilities
• 🔧 Extensible tools system
• 📊 Built-in monitoring and logging

${chalk.yellow('🚀 Quick Start:')}
1. Run the interactive setup: ${chalk.cyan('npm run setup')}
2. Start Redis: ${chalk.cyan('npm run redis:start')}
3. Start the bot: ${chalk.cyan('npm run dev')}

${chalk.yellow('📚 Helpful Commands:')}
• ${chalk.cyan('npm run help')} - Show all available commands
• ${chalk.cyan('npm run health')} - Check system health
• ${chalk.cyan('npm run setup')} - Interactive configuration wizard

${chalk.gray('For detailed documentation, check README.md and the docs/ folder')}
${chalk.gray('Happy coding! 🚀')}
`;

console.log(welcome);
