import { collectCoreAuthHealth, type MonitoringEnv } from '../server/cloud-console/monitoring-collector'

/** Cron-only Worker: no fetch handler, URL, or browser-visible secret. */
const monitoringWorker = {
  async scheduled(_event: unknown, env: MonitoringEnv): Promise<void> {
    await collectCoreAuthHealth(env)
  }
}

export default monitoringWorker
