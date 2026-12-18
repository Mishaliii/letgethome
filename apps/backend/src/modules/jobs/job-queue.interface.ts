export const JOB_QUEUE = Symbol('JOB_QUEUE');

export type JobHandler = (payload: Record<string, unknown>) => Promise<void>;

export interface JobRunResult {
  ok: true;
  processed: number;
  failed: number;
}

export interface JobQueue {
  enqueue(type: string, payload: Record<string, unknown>, runAt?: Date): Promise<string>;
  registerHandler(type: string, handler: JobHandler): void;
  runDueJobs(limit?: number): Promise<{ processed: number; failed: number }>;
}
