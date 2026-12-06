import {
  listDevices,
  listReadings,
  listGovRecords,
  listAlerts,
  listReports,
  listLabRecords,
  getSettings,
  listAuditLogs,
} from "./dataService.js";
import { listWqmisRecords } from "./wqmisService.js";
import { listOsmInfrastructure } from "./osmService.js";

export async function getDashboardData() {
  const [readings, govRecords, devices, alerts, reports, wqmis, infrastructure, settings] =
    await Promise.all([
      listReadings({ limit: 48 }),
      listGovRecords({ limit: 48 }),
      listDevices(),
      listAlerts({ limit: 5 }),
      listReports(),
      listWqmisRecords({ limit: 1 }),
      listOsmInfrastructure({ limit: 500 }),
      getSettings(),
    ]);

  return {
    readings,
    govRecords,
    devices,
    alerts,
    reports,
    wqmis,
    infrastructure,
    settings,
  };
}

export { listDevices, listReadings, listGovRecords, listAlerts, listReports };
export { listLabRecords, getSettings, listAuditLogs };
export { listWqmisRecords, listOsmInfrastructure };
