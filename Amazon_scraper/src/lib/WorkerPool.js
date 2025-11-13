/**
 * WorkerPool.js
 *
 * Production-ready worker pool implementation with task queue,
 * automatic retries, and timeout handling.
 */

/**
 * Task Queue - FIFO queue for managing tasks
 */
class TaskQueue {
  constructor() {
    this.queue = [];
    this.listeners = [];
  }

  enqueue(task) {
    this.queue.push(task);
    this.notifyListeners();
  }

  dequeue() {
    return this.queue.shift();
  }

  size() {
    return this.queue.length;
  }

  isEmpty() {
    return this.queue.length === 0;
  }

  onTaskAvailable(callback) {
    this.listeners.push(callback);
  }

  notifyListeners() {
    this.listeners.forEach(listener => listener());
  }
}

/**
 * Worker - Processes tasks with timeout and retry logic
 */
class Worker {
  constructor(id, taskQueue, processor, options = {}) {
    this.id = id;
    this.taskQueue = taskQueue;
    this.processor = processor;
    this.timeout = options.timeout || 30000;
    this.maxRetries = options.maxRetries || 2;
    this.isRunning = false;
    this.currentTask = null;
  }

  async start() {
    this.isRunning = true;

    while (this.isRunning) {
      const task = this.taskQueue.dequeue();

      if (!task) {
        await this.waitForTask();
        if (!this.isRunning) break;
        continue;
      }

      this.currentTask = task;
      await this.processTask(task);
      this.currentTask = null;
    }
  }

  async waitForTask() {
    return new Promise(resolve => {
      const listener = () => {
        resolve();
        const index = this.taskQueue.listeners.indexOf(listener);
        if (index > -1) {
          this.taskQueue.listeners.splice(index, 1);
        }
      };
      this.taskQueue.onTaskAvailable(listener);

      const checkInterval = setInterval(() => {
        if (!this.isRunning || !this.taskQueue.isEmpty()) {
          clearInterval(checkInterval);
          resolve();
        }
      }, 100);
    });
  }

  async processTask(task) {
    let attempt = 0;
    let success = false;

    while (attempt <= this.maxRetries && !success) {
      try {
        const result = await this.processWithTimeout(task);

        if (task.onSuccess) {
          task.onSuccess(result);
        }
        success = true;
      } catch (error) {
        attempt++;

        if (attempt > this.maxRetries) {
          if (task.onFailure) {
            task.onFailure(error, attempt);
          }
        } else {
          if (task.onRetry) {
            task.onRetry(error, attempt);
          }
        }
      }
    }
  }

  async processWithTimeout(task) {
    return Promise.race([
      this.processor(task.data),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Worker timeout')), this.timeout)
      )
    ]);
  }

  stop() {
    this.isRunning = false;
  }
}

/**
 * Worker Pool - Manages multiple workers
 */
class WorkerPool {
  constructor(size, processor, options = {}) {
    this.size = size;
    this.processor = processor;
    this.options = options;
    this.taskQueue = new TaskQueue();
    this.workers = [];
    this.results = [];
    this.isRunning = false;
  }

  async start() {
    this.isRunning = true;

    for (let i = 0; i < this.size; i++) {
      const worker = new Worker(
        i + 1,
        this.taskQueue,
        this.processor,
        this.options
      );
      this.workers.push(worker);

      worker.start().catch(err => {
        console.error(`Worker ${worker.id} error:`, err.message);
      });
    }
  }

  addTask(data, callbacks = {}) {
    const task = {
      data,
      onSuccess: (result) => {
        this.results.push(result);
        if (callbacks.onSuccess) callbacks.onSuccess(result);
      },
      onFailure: (error, attempts) => {
        this.results.push({ success: false, error: error.message, attempts });
        if (callbacks.onFailure) callbacks.onFailure(error, attempts);
      },
      onRetry: callbacks.onRetry
    };

    this.taskQueue.enqueue(task);
  }

  async waitForCompletion() {
    return new Promise(resolve => {
      const checkInterval = setInterval(() => {
        const allIdle = this.workers.every(w => w.currentTask === null);
        const queueEmpty = this.taskQueue.isEmpty();

        if (allIdle && queueEmpty) {
          clearInterval(checkInterval);
          resolve();
        }
      }, 100);
    });
  }

  async stop() {
    this.workers.forEach(w => w.stop());
    this.isRunning = false;

    await new Promise(resolve => setTimeout(resolve, 500));
  }

  getResults() {
    return this.results;
  }

  getStats() {
    return {
      total: this.results.length,
      successful: this.results.filter(r => r.success !== false).length,
      failed: this.results.filter(r => r.success === false).length,
      queued: this.taskQueue.size()
    };
  }
}

module.exports = WorkerPool;
