import dotenv from 'dotenv';
dotenv.config();
import { connectDB } from './services/db';
import { run } from './orchestrator';
import pino from 'pino';




const log = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: {
    target: 'pino-pretty',
    options: {
      colorize: true
    }
  }
});

// Load environment variables


async function main() {
  try {
    // Validate required environment variables
    // console.log("hello")
    // console.log(process.env.MONGODB_URI , process.env.GROQ_API_KEY)
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI environment variable is required');
    }
    
    if (!process.env.GROQ_API_KEY) {
      throw new Error('GROQ_API_KEY environment variable is required');
    }

    log.info('Connecting to database...');
    await connectDB(process.env.MONGODB_URI);

    log.info('Starting HR Policy extraction agent...');
    const stats = await run();

    log.info({
      inserted: stats.inserted,
      updated: stats.updated,
      skipped: stats.skipped,
      errors: stats.errors,
      total: stats.inserted + stats.updated + stats.skipped + stats.errors
    }, 'Final statistics');

    process.exit(0);
  } catch (error) {
    log.error({ 
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined
    }, 'Fatal error');
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  log.info('Shutting down gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  log.info('Shutting down gracefully...');
  process.exit(0);
});

main();
