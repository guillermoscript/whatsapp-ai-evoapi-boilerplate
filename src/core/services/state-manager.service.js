import { Logger } from '../utils/logger.js';

/**
 * State Manager Service - Manages application state and shared data
 * This is part of the core framework - modify with caution
 */
export class StateManager {
    constructor() {
        this.logger = new Logger('StateManager');
        this.state = new Map();
        this.listeners = new Map();
        
        // Initialize default state
        this.initializeDefaultState();
        
        this.logger.info('State Manager initialized');
    }

    /**
     * Initialize default application state
     */
    initializeDefaultState() {
        this.setState('app', {
            startTime: Date.now(),
            version: process.env.npm_package_version || '1.0.0',
            environment: process.env.NODE_ENV || 'development'
        });

        this.setState('statistics', {
            totalMessages: 0,
            totalUsers: 0,
            totalBatches: 0,
            totalErrors: 0,
            startTime: Date.now()
        });

        this.setState('features', {
            humanHandover: true,
            messagesBatching: true,
            multiModal: true,
            redisEnabled: true
        });

        this.logger.debug('Default state initialized');
    }

    /**
     * Set a state value
     * @param {string} key - State key
     * @param {*} value - State value
     * @param {boolean} notify - Whether to notify listeners
     */
    setState(key, value, notify = true) {
        const previousValue = this.state.get(key);
        this.state.set(key, value);
        
        this.logger.debug(`State updated: ${key}`, { 
            hasListeners: this.listeners.has(key),
            previousExists: previousValue !== undefined
        });

        // Notify listeners if enabled
        if (notify && this.listeners.has(key)) {
            const listeners = this.listeners.get(key);
            listeners.forEach(listener => {
                try {
                    listener(value, previousValue);
                } catch (error) {
                    this.logger.error('Error in state listener:', error, { key });
                }
            });
        }
    }

    /**
     * Get a state value
     * @param {string} key - State key
     * @param {*} defaultValue - Default value if key doesn't exist
     * @returns {*} State value
     */
    getState(key, defaultValue = null) {
        return this.state.get(key) ?? defaultValue;
    }

    /**
     * Update nested state properties
     * @param {string} key - State key
     * @param {Object} updates - Object with properties to update
     */
    updateState(key, updates) {
        const currentValue = this.getState(key, {});
        const newValue = { ...currentValue, ...updates };
        this.setState(key, newValue);
    }

    /**
     * Delete a state key
     * @param {string} key - State key to delete
     * @returns {boolean} True if key existed and was deleted
     */
    deleteState(key) {
        const existed = this.state.has(key);
        this.state.delete(key);
        
        if (existed) {
            this.logger.debug(`State deleted: ${key}`);
        }
        
        return existed;
    }

    /**
     * Check if a state key exists
     * @param {string} key - State key
     * @returns {boolean} True if key exists
     */
    hasState(key) {
        return this.state.has(key);
    }

    /**
     * Get all state keys
     * @returns {Array} Array of state keys
     */
    getStateKeys() {
        return Array.from(this.state.keys());
    }

    /**
     * Get all state as an object
     * @returns {Object} All state data
     */
    getAllState() {
        const result = {};
        for (const [key, value] of this.state.entries()) {
            result[key] = value;
        }
        return result;
    }

    /**
     * Clear all state
     */
    clearState() {
        this.state.clear();
        this.initializeDefaultState();
        this.logger.info('State cleared and reinitialized');
    }

    /**
     * Add a listener for state changes
     * @param {string} key - State key to listen to
     * @param {Function} listener - Listener function (receives newValue, oldValue)
     * @returns {Function} Unsubscribe function
     */
    addListener(key, listener) {
        if (!this.listeners.has(key)) {
            this.listeners.set(key, new Set());
        }
        
        this.listeners.get(key).add(listener);
        
        this.logger.debug(`Listener added for state: ${key}`);
        
        // Return unsubscribe function
        return () => {
            if (this.listeners.has(key)) {
                this.listeners.get(key).delete(listener);
                if (this.listeners.get(key).size === 0) {
                    this.listeners.delete(key);
                }
            }
        };
    }

    /**
     * Remove all listeners for a key
     * @param {string} key - State key
     */
    removeListeners(key) {
        this.listeners.delete(key);
        this.logger.debug(`All listeners removed for state: ${key}`);
    }

    // Convenience methods for common state operations

    /**
     * Increment a numeric state value
     * @param {string} key - State key
     * @param {number} amount - Amount to increment (default: 1)
     */
    incrementState(key, amount = 1) {
        const currentValue = this.getState(key, 0);
        this.setState(key, currentValue + amount);
    }

    /**
     * Decrement a numeric state value
     * @param {string} key - State key
     * @param {number} amount - Amount to decrement (default: 1)
     */
    decrementState(key, amount = 1) {
        const currentValue = this.getState(key, 0);
        this.setState(key, Math.max(0, currentValue - amount));
    }

    /**
     * Add an item to an array state
     * @param {string} key - State key
     * @param {*} item - Item to add
     */
    addToArrayState(key, item) {
        const currentArray = this.getState(key, []);
        this.setState(key, [...currentArray, item]);
    }

    /**
     * Remove an item from an array state
     * @param {string} key - State key
     * @param {*} item - Item to remove
     */
    removeFromArrayState(key, item) {
        const currentArray = this.getState(key, []);
        this.setState(key, currentArray.filter(i => i !== item));
    }

    // Statistics helpers

    /**
     * Increment message count
     */
    incrementMessageCount() {
        this.updateState('statistics', {
            totalMessages: this.getState('statistics').totalMessages + 1
        });
    }

    /**
     * Increment user count
     */
    incrementUserCount() {
        this.updateState('statistics', {
            totalUsers: this.getState('statistics').totalUsers + 1
        });
    }

    /**
     * Increment batch count
     */
    incrementBatchCount() {
        this.updateState('statistics', {
            totalBatches: this.getState('statistics').totalBatches + 1
        });
    }

    /**
     * Increment error count
     */
    incrementErrorCount() {
        this.updateState('statistics', {
            totalErrors: this.getState('statistics').totalErrors + 1
        });
    }

    /**
     * Get application statistics
     * @returns {Object} Application statistics
     */
    getStatistics() {
        const stats = this.getState('statistics');
        const app = this.getState('app');
        
        return {
            ...stats,
            uptime: Date.now() - app.startTime,
            uptimeFormatted: this.formatUptime(Date.now() - app.startTime)
        };
    }

    /**
     * Format uptime in human readable format
     * @param {number} ms - Milliseconds
     * @returns {string} Formatted uptime
     */
    formatUptime(ms) {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        if (days > 0) {
            return `${days}d ${hours % 24}h ${minutes % 60}m`;
        } else if (hours > 0) {
            return `${hours}h ${minutes % 60}m`;
        } else if (minutes > 0) {
            return `${minutes}m ${seconds % 60}s`;
        } else {
            return `${seconds}s`;
        }
    }

    /**
     * Get memory usage statistics
     * @returns {Object} Memory usage
     */
    getMemoryUsage() {
        const usage = process.memoryUsage();
        return {
            rss: Math.round(usage.rss / 1024 / 1024 * 100) / 100, // MB
            heapTotal: Math.round(usage.heapTotal / 1024 / 1024 * 100) / 100, // MB
            heapUsed: Math.round(usage.heapUsed / 1024 / 1024 * 100) / 100, // MB
            external: Math.round(usage.external / 1024 / 1024 * 100) / 100, // MB
            arrayBuffers: Math.round(usage.arrayBuffers / 1024 / 1024 * 100) / 100 // MB
        };
    }

    /**
     * Get health status
     * @returns {Object} Health status
     */
    getHealthStatus() {
        const stats = this.getStatistics();
        const memory = this.getMemoryUsage();
        const features = this.getState('features');

        return {
            status: 'healthy',
            uptime: stats.uptime,
            statistics: stats,
            memory: memory,
            features: features,
            stateKeys: this.getStateKeys().length,
            listeners: Array.from(this.listeners.keys()).length
        };
    }

    /**
     * Export state to JSON
     * @returns {string} JSON representation of state
     */
    exportState() {
        return JSON.stringify(this.getAllState(), null, 2);
    }

    /**
     * Import state from JSON
     * @param {string} jsonString - JSON state to import
     * @param {boolean} merge - Whether to merge with existing state
     */
    importState(jsonString, merge = false) {
        try {
            const importedState = JSON.parse(jsonString);
            
            if (!merge) {
                this.clearState();
            }
            
            for (const [key, value] of Object.entries(importedState)) {
                this.setState(key, value, false); // Don't notify during import
            }
            
            this.logger.info('State imported successfully', {
                merge,
                keysImported: Object.keys(importedState).length
            });
        } catch (error) {
            this.logger.error('Error importing state:', error);
            throw new Error(`Failed to import state: ${error.message}`);
        }
    }
}
