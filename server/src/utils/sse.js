import { EventEmitter } from 'events';

class JobEventBus extends EventEmitter {
  constructor() {
    super();
    this.history = new Map();
  }

  emitJobEvent(jobId, eventName, data) {
    const entry = { event: eventName, data, ts: Date.now() };
    if (!this.history.has(jobId)) {
      this.history.set(jobId, []);
    }
    this.history.get(jobId).push(entry);
    this.emit(jobId, entry);

    // Clean up buffered history 10 minutes after terminal event
    if (eventName === 'complete' || eventName === 'error') {
      setTimeout(() => {
        this.history.delete(jobId);
      }, 10 * 60 * 1000).unref();
    }
  }

  getHistory(jobId) {
    return this.history.get(jobId) || [];
  }
}

export const jobBus = new JobEventBus();
