export interface Task {
  name: string;
  min: number;
  max: number;
  likely?: number;
  parallel?: boolean;
}

export interface SimulationResult {
  percentiles: Record<number, number>;
  histogram: { bucket: number; count: number }[];
  mean: number;
  median: number;
  startDate: Date;
}

/** Sample from a uniform distribution on [min, max] */
function sampleUniform(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/** Sample from a triangular distribution on [min, max] with mode=likely */
function sampleTriangular(min: number, max: number, likely: number): number {
  const u = Math.random();
  const fc = (likely - min) / (max - min);
  if (u < fc) {
    return min + Math.sqrt(u * (max - min) * (likely - min));
  }
  return max - Math.sqrt((1 - u) * (max - min) * (max - likely));
}

function sampleTask(task: Task): number {
  if (task.min === task.max) return task.min;
  if (task.likely !== undefined) {
    return sampleTriangular(task.min, task.max, task.likely);
  }
  return sampleUniform(task.min, task.max);
}

/**
 * Run Monte Carlo simulation.
 *
 * Tasks are processed in order. A task with `parallel: true` runs in parallel
 * with the immediately preceding group of parallel tasks (or the preceding
 * sequential task). Sequential tasks add their duration to the running total.
 *
 * Example: [A(seq), B(par), C(par), D(seq)]
 *   total = A_duration  (A is sequential — add it)
 *   group = max(A_duration, B_duration, C_duration)  -- B,C are parallel with A
 *   Wait — the parallel group *replaces* A's contribution:
 *
 * Cleaner model: walk tasks, collect parallel groups.
 *   - A sequential task closes any open parallel group, adds group max, then
 *     starts a new group with itself.
 *   - A parallel task joins the open group.
 *   - At the end, close the final group.
 */
export function simulate(tasks: Task[], iterations: number = 10_000, startDate?: Date): SimulationResult {
  const totals: number[] = new Array(iterations);
  const start = startDate ?? new Date();

  for (let i = 0; i < iterations; i++) {
    let total = 0;
    let groupMax = 0;
    let inGroup = false;

    for (const task of tasks) {
      const duration = sampleTask(task);

      if (task.parallel && inGroup) {
        // Continue the parallel group — track the max
        groupMax = Math.max(groupMax, duration);
      } else {
        // Close previous group if any
        if (inGroup) {
          total += groupMax;
        }
        // Start a new group with this task
        groupMax = duration;
        inGroup = true;
      }
    }

    // Close final group
    if (inGroup) {
      total += groupMax;
    }

    totals[i] = total;
  }

  totals.sort((a, b) => a - b);

  const percentileKeys = [10, 25, 50, 75, 90, 95];
  const percentiles: Record<number, number> = {};
  for (const p of percentileKeys) {
    const idx = Math.min(Math.floor((p / 100) * iterations), iterations - 1);
    percentiles[p] = Math.ceil(totals[idx]);
  }

  const sum = totals.reduce((a, b) => a + b, 0);
  const mean = sum / iterations;
  const median = totals[Math.floor(iterations / 2)];

  // Build histogram
  const minVal = Math.floor(totals[0]);
  const maxVal = Math.ceil(totals[iterations - 1]);
  const range = maxVal - minVal;
  const bucketCount = Math.max(1, Math.min(range + 1, 40));
  const bucketSize = range / bucketCount;

  const counts = new Array<number>(bucketCount).fill(0);
  for (const t of totals) {
    const idx = Math.min(Math.floor((t - minVal) / bucketSize), bucketCount - 1);
    counts[idx]++;
  }

  const histogram = counts.map((count, i) => ({
    bucket: minVal + (i + 0.5) * bucketSize,
    count,
  }));

  return {
    percentiles,
    histogram,
    mean: Math.round(mean * 10) / 10,
    median: Math.round(median * 10) / 10,
    startDate: start,
  };
}
