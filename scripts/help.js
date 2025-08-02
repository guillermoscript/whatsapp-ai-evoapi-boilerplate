#!/usr/bin/env node

import chalk from 'chalk';

const help = `
${chalk.cyan('🚀 WhatsApp Bot Boilerplate - Available Commands')}

${chalk.blue('Setup & Configuration:')}
  ${chalk.green('npm run setup')}           Interactive setup wizard
  ${chalk.green('npm run setup:interactive')} Same as above (alias)
  ${chalk.green('npm run health')}          Check system health & configuration
  ${chalk.green('npm run status')}          Check system health & configuration (alias)

${chalk.blue('Development:')}
  ${chalk.green('npm run dev')}             Start bot in development mode
  ${chalk.green('npm start')}               Start bot in production mode
  ${chalk.green('npm test')}                Run tests
  ${chalk.green('npm run lint')}            Check code style
  ${chalk.green('npm run lint:fix')}        Fix code style issues

${chalk.blue('Redis Management:')}
  ${chalk.green('npm run redis:start')}     Start Redis + Web UI with Docker
  ${chalk.green('npm run redis:ui')}        Start Redis Web UI only
  ${chalk.green('npm run redis:stop')}      Stop Redis containers

${chalk.blue('Docker:')}
  ${chalk.green('npm run docker:build')}    Build Docker image
  ${chalk.green('npm run docker:run')}      Run Docker container

${chalk.blue('Quick Commands:')}
  ${chalk.green('node scripts/help.js')}    Show this help
  ${chalk.green('npm run help')}            Show this help (if added to package.json)

${chalk.yellow('💡 First time setup?')} Run: ${chalk.cyan('npm run setup')}
${chalk.yellow('🔧 Need to reconfigure?')} Edit the ${chalk.cyan('.env')} file or run setup again
${chalk.yellow('📚 Documentation:')} Check ${chalk.cyan('README.md')} and ${chalk.cyan('docs/')} folder

${chalk.gray('For more information, visit the project repository or check the documentation.')}
`;

console.log(help);
