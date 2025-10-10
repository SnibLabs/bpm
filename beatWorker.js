// beatWorker.js - Dual-mode: safe as <script> tag OR as Worker
// When loaded via <script>, does nothing (guard exits early)
// When loaded as Worker, processes beat detection

(function() {
  'use strict';
  // Guard: if in window/document context, exit immediately
  try {
    if (typeof window !== 'undefined' && typeof window.document !== 'undefined') {
      return;
    }
  } catch (e) {
    // Continue if window reference fails
  }

  // Worker context: use global scope with safer detection
  let workerScope;
  try {
    // Try direct evaluation first (most reliable for workers)
    workerScope = (1, eval)('this');
  } catch (e) {
    try {
      // Fallback to global scope detection using function scope
      workerScope = (function() { return this; }).call(null);
    } catch (e2) {
      try {
        // Function constructor not available in workers - use fallback
        workerScope = {};
      } catch (e3) {
        // Final fallback - create minimal scope
        workerScope = {};
      }
    }
  }

  // Ensure we have postMessage capability
  if (!workerScope || typeof workerScope.postMessage !== 'function') {
    try {
      // Try to get scope using available global references
      if (typeof this !== 'undefined' && typeof this.postMessage === 'function') {
        workerScope = this;
      }
    } catch (e) {
      // If all else fails, use empty object
    }
  }

  // Final safety check
  if (!workerScope) {
    workerScope = {};
  }

  try {
    workerScope.onmessage = function(e) {
    const { channelDataBuffer, sampleRate, frameSize = 1024, hopSize = 512 } = e.data || {};
    if (!channelDataBuffer || !sampleRate) {
      workerScope.postMessage({ error: 'Invalid data' });
      return;
    }

    const channelData = new Float32Array(channelDataBuffer);

    // Energy per frame
    const energies = [];
    for (let i = 0; i <= channelData.length - frameSize; i += hopSize) {
      let sum = 0;
      for (let j = 0; j < frameSize; ++j) {
        const v = channelData[i + j];
        sum += v * v;
      }
      energies.push(sum / frameSize);
    }

    // Moving average (local energy)
    const localAvgWindow = 43; // ~0.5s at 44.1kHz with hopSize 512
    const localAvg = new Float32Array(energies.length);
    for (let i = 0; i < energies.length; ++i) {
      let sum = 0;
      let count = 0;
      const start = i - localAvgWindow;
      const end = i + localAvgWindow;
      for (let j = start < 0 ? 0 : start; j < (end > energies.length ? energies.length : end); ++j) {
        sum += energies[j];
        count++;
      }
      localAvg[i] = sum / count;
    }

    // Beat detection: energy > 1.3 * local average with debounce
    const beatTimes = [];
    const thresholdMul = 1.3;
    const debounceSec = 0.18;
    const hopDur = hopSize / sampleRate;

    let lastBeatTime = -Infinity;
    for (let i = 0; i < energies.length; ++i) {
      if (energies[i] > thresholdMul * localAvg[i]) {
        const t = i * hopDur;
        if (t - lastBeatTime > debounceSec) {
          beatTimes.push(t);
          lastBeatTime = t;
        }
      }
    }

    // Return beat times
    workerScope.postMessage({ beatTimes });
    };
  } catch (e) {
    // Fallback: basic error handler
    if (typeof workerScope !== 'undefined' && workerScope.postMessage) {
      workerScope.postMessage({ error: 'Worker initialization failed' });
    }
  }
})();