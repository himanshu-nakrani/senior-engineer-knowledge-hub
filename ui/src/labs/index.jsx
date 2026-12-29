import { BinarySearch, SlidingWindow } from './arrays.jsx';
import { PathFinding } from './paths.jsx';
import { HashRing, Queue, RateLimiter } from './systems.jsx';
import { Raft } from './raft.jsx';
import { Attention, GradientDescent, Sampling, Threshold } from './models.jsx';
import { VectorSearch } from './vectors.jsx';

export const LABS = {
  'binary-search': BinarySearch,
  'sliding-window': SlidingWindow,
  'path-finding': PathFinding,
  'rate-limiter': RateLimiter,
  'vector-search': VectorSearch,
  raft: Raft,
  'hash-ring': HashRing,
  queue: Queue,
  'gradient-descent': GradientDescent,
  threshold: Threshold,
  attention: Attention,
  sampling: Sampling,
};
