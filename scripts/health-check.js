#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import chalk from 'chalk';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..');

// Load environment variables
dotenv.config({ path: path.join(projectRoot, '.env') });

function checkFile(filePath, name) {
  const exists = fs.existsSync(filePath);
  console.log(`${exists ? '✅' : '❌'} ${name}: ${exists ? 'Found' : 'Missing'}`);
  return exists;
}

function checkEnvVar(varName, required = false) {
  const value = process.env[varName];
  const exists = !!value;
  const icon = exists ? '✅' : (required ? '❌' : '⚠️ ');
  const status = exists ? 'Set' : (required ? 'Missing (Required)' : 'Not set');
  console.log(`${icon} ${varName}: ${status}`);
  return exists;
}

function checkDirectory(dirPath, name) {
  const exists = fs.existsSync(dirPath);
  console.log(`${exists ? '✅' : '❌'} ${name}: ${exists ? 'Found' : 'Missing'}`);
  return exists;
}

async function checkRedisConnection() {
  try {
    // Try to connect to Redis
    const redis = await import('redis');
    const client = redis.createClient({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT) || 6379,
      password: process.env.REDIS_PASSWORD || undefined,
      database: parseInt(process.env.REDIS_DB) || 0,
      connectTimeout: 5000
    });
    
    await client.connect();
    await client.ping();
    await client.disconnect();
    
    console.log('✅ Redis: Connected successfully');
    return true;
  } catch (error) {
    console.log(`❌ Redis: Connection failed (${error.message})`);
    return false;
  }
}

async function main() {
  console.log(chalk.cyan('🔍 WhatsApp Bot Health Check\n'));
  
  // Check files
  console.log(chalk.blue('📁 Files & Directories:'));
  checkFile(path.join(projectRoot, '.env'), '.env file');
  checkFile(path.join(projectRoot, 'package.json'), 'package.json');
  checkDirectory(path.join(projectRoot, 'src'), 'src directory');
  checkDirectory(path.join(projectRoot, 'logs'), 'logs directory');
  
  // Check environment variables
  console.log(chalk.blue('\n⚙️  Required Environment Variables:'));
  const hasEvoApiKey = checkEnvVar('EVOAPI_API_KEY', true);
  const hasEvoInstance = checkEnvVar('EVOAPI_INSTANCE_NAME', true);
  
  console.log(chalk.blue('\n🧠 AI Configuration:'));
  const hasOpenAI = checkEnvVar('OPENAI_API_KEY');
  const hasAnthropic = checkEnvVar('ANTHROPIC_API_KEY');
  const hasGoogle = checkEnvVar('GOOGLE_AI_API_KEY');
  const hasAnyAI = hasOpenAI || hasAnthropic || hasGoogle;
  
  if (!hasAnyAI) {
    console.log('⚠️  No AI API key configured - bot will use placeholder responses');
  }
  
  console.log(chalk.blue('\n🔄 Redis Configuration:'));
  checkEnvVar('REDIS_HOST');
  checkEnvVar('REDIS_PORT');
  
  // Try Redis connection
  console.log(chalk.blue('\n🔌 Connection Tests:'));
  const redisConnected = await checkRedisConnection();
  
  // Overall status
  console.log(chalk.blue('\n📊 Overall Status:'));
  const criticalIssues = !hasEvoApiKey || !hasEvoInstance;
  const warnings = !hasAnyAI || !redisConnected;
  
  if (criticalIssues) {
    console.log(chalk.red('❌ Critical issues found - bot will not start properly'));
    console.log(chalk.yellow('💡 Run: npm run setup'));
  } else if (warnings) {
    console.log(chalk.yellow('⚠️  Some optional features may not work properly'));
    console.log(chalk.yellow('💡 Check the warnings above and update your .env file'));
  } else {
    console.log(chalk.green('✅ All systems ready - bot should start successfully'));
  }
  
  // Next steps
  console.log(chalk.blue('\n🚀 Next Steps:'));
  if (criticalIssues) {
    console.log('1. Run the setup wizard: npm run setup');
    console.log('2. Or manually edit your .env file');
  } else {
    if (!redisConnected) {
      console.log('1. Start Redis: npm run redis:start');
    }
    console.log(`${!redisConnected ? '2' : '1'}. Start the bot: npm run dev`);
  }
}

main().catch(error => {
  console.error(chalk.red('Health check failed:'), error.message);
  process.exit(1);
});
