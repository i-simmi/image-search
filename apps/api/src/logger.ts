import pino from "pino";
import type { Config } from "./config.ts";

export type Logger = pino.Logger;

export function createLogger(level: Config["logLevel"]): Logger {
  // base: null leaves the machine's host name and pid out of every line.
  return pino({ level, base: null });
}
