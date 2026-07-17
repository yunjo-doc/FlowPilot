const LOG_PREFIX = '[FlowPilot]';

function formatArgs(args) {
  return args.map((value) => {
    if (typeof value === 'string') {
      return value;
    }

    try {
      return JSON.stringify(value);
    } catch {
      return value;
    }
  });
}

export const logger = {
  debug: (...args) => console.debug(LOG_PREFIX, ...formatArgs(args)),
  info: (...args) => console.info(LOG_PREFIX, ...formatArgs(args)),
  warn: (...args) => console.warn(LOG_PREFIX, ...formatArgs(args)),
  error: (...args) => console.error(LOG_PREFIX, ...formatArgs(args)),
};
