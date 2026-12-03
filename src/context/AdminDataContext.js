import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { apiClient, extractResponsePayload } from "../utils/apiClient";

const ENDPOINT_CONFIG = {
  user: { url: "admin/getuser", key: "message", ttl: 120000, defaultValue: null },
  employees: { url: "admin/getalluser", key: "message", ttl: 60000, defaultValue: [] },
  projects: { url: "admin/getallproject", key: "message", ttl: 60000, defaultValue: [] },
  tasks: { url: "admin/getalltask", key: "message", ttl: 45000, defaultValue: [] },
  attendance: { url: "admin/getattendance", key: "message", ttl: 45000, defaultValue: [] },
  reports: { url: "admin/getreports", key: "message", ttl: 45000, defaultValue: [] },
  metrics: { url: "admin/getmetrics", key: "message", ttl: 60000, defaultValue: [] },
  redflags: { url: "admin/getredflags", key: "message", ttl: 45000, defaultValue: [] },
  roles: { url: "admin/getroles", key: "message", ttl: 60000, defaultValue: [] },
  tickets: { url: "admin/gettickets", key: "data", ttl: 45000, defaultValue: [] },
  announcements: { url: "admin/getannouncements", key: "message", ttl: 45000, defaultValue: [] },
  sla: { url: "admin/getsla", key: "message", ttl: 60000, defaultValue: [] },
  scores: { url: "admin/getscores", key: "message", ttl: 60000, defaultValue: [] },
  exports: { url: "admin/exports", key: null, ttl: 20000, defaultValue: [] },
  subtasks: { url: "employee/getsubtask", key: "message", ttl: 45000, defaultValue: [] },
  events: { url: "employee/events", key: "data", ttl: 30000, defaultValue: [] },
  reviews: { url: "manager/reviews", key: "data", ttl: 45000, defaultValue: [] },
  jobs: { url: "hr/jobs", key: "data", ttl: 60000, defaultValue: [] },
};

const AdminDataContext = createContext(null);

export const AdminDataProvider = ({ children }) => {
  const [store, setStore] = useState({});
  const [loadingMap, setLoadingMap] = useState({});
  const [errorMap, setErrorMap] = useState({});

  const storeRef = useRef(store);
  storeRef.current = store;

  const fetchedAtRef = useRef({});
  const inflightRef = useRef({});

  const fetchResource = useCallback(async (resourceKey, options = {}) => {
    const { force = false, silent = false } = options;
    const cfg = ENDPOINT_CONFIG[resourceKey];
    if (!cfg) {
      throw new Error(`Unknown admin resource: ${resourceKey}`);
    }

    const now = Date.now();
    const lastFetched = fetchedAtRef.current[resourceKey] || 0;
    const hasCached = resourceKey in storeRef.current && storeRef.current[resourceKey] !== undefined;

    if (!force && hasCached && now - lastFetched < cfg.ttl) {
      return storeRef.current[resourceKey];
    }

    if (inflightRef.current[resourceKey]) {
      return inflightRef.current[resourceKey];
    }

    if (!hasCached && !silent) {
      setLoadingMap((prev) => ({ ...prev, [resourceKey]: true }));
    }

    const promise = apiClient
      .get(cfg.url)
      .then((res) => {
        const data = cfg.key ? extractResponsePayload(res, cfg.key) : res.data;
        const normalized = data ?? cfg.defaultValue;
        fetchedAtRef.current[resourceKey] = Date.now();
        setStore((prev) => ({ ...prev, [resourceKey]: normalized }));
        setErrorMap((prev) => ({ ...prev, [resourceKey]: null }));
        return normalized;
      })
      .catch((err) => {
        setErrorMap((prev) => ({ ...prev, [resourceKey]: err }));
        if (!hasCached) {
          setStore((prev) => ({ ...prev, [resourceKey]: cfg.defaultValue }));
        }
        throw err;
      })
      .finally(() => {
        delete inflightRef.current[resourceKey];
        setLoadingMap((prev) => ({ ...prev, [resourceKey]: false }));
      });

    inflightRef.current[resourceKey] = promise;
    return promise;
  }, []);

  const fetchMany = useCallback(
    async (keys = [], options = {}) => {
      const results = await Promise.allSettled(
        keys.map((k) => fetchResource(k, options))
      );
      return results;
    },
    [fetchResource]
  );

  const setResourceData = useCallback((resourceKey, updater) => {
    fetchedAtRef.current[resourceKey] = Date.now();
    setStore((prev) => {
      const current = prev[resourceKey] ?? ENDPOINT_CONFIG[resourceKey]?.defaultValue;
      const next = typeof updater === "function" ? updater(current) : updater;
      return { ...prev, [resourceKey]: next };
    });
  }, []);

  const upsertResourceItem = useCallback((resourceKey, item, { prepend = true } = {}) => {
    if (!item || !item._id) return;
    setResourceData(resourceKey, (prev) => {
      const list = Array.isArray(prev) ? prev : [];
      const exists = list.some((entry) => String(entry._id) === String(item._id));
      if (exists) {
        return list.map((entry) =>
          String(entry._id) === String(item._id) ? { ...entry, ...item } : entry
        );
      }
      return prepend ? [item, ...list] : [...list, item];
    });
  }, [setResourceData]);

  const removeResourceItem = useCallback((resourceKey, itemId) => {
    if (!itemId) return;
    setResourceData(resourceKey, (prev) =>
      Array.isArray(prev)
        ? prev.filter((entry) => String(entry._id) !== String(itemId))
        : prev
    );
  }, [setResourceData]);

  const invalidate = useCallback((keys) => {
    const list = Array.isArray(keys) ? keys : [keys];
    list.forEach((k) => {
      delete fetchedAtRef.current[k];
    });
  }, []);

  const clearAll = useCallback(() => {
    fetchedAtRef.current = {};
    inflightRef.current = {};
    setStore({});
    setLoadingMap({});
    setErrorMap({});
  }, []);

  const value = {
    store,
    loadingMap,
    errorMap,
    fetchResource,
    fetchMany,
    setResourceData,
    upsertResourceItem,
    removeResourceItem,
    invalidate,
    clearAll,
  };

  return (
    <AdminDataContext.Provider value={value}>
      {children}
    </AdminDataContext.Provider>
  );
};

export const useAdminData = () => {
  const ctx = useContext(AdminDataContext);
  if (!ctx) {
    throw new Error("useAdminData must be used inside AdminDataProvider");
  }
  return ctx;
};

export const useAdminResources = (keys = [], { enabled = true, force = false } = {}) => {
  const { store, loadingMap, errorMap, fetchMany } = useAdminData();
  const keysSignature = keys.join("|");

  useEffect(() => {
    if (!enabled || keys.length === 0) return;
    fetchMany(keys, { force });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, force, keysSignature]);

  const isLoading = keys.some(
    (k) => Boolean(loadingMap[k]) && store[k] === undefined
  );
  const isRefreshing = keys.some((k) => Boolean(loadingMap[k]));

  const data = {};
  keys.forEach((k) => {
    data[k] = store[k] ?? ENDPOINT_CONFIG[k]?.defaultValue;
  });

  const refresh = useCallback(
    () => fetchMany(keys, { force: true }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fetchMany, keysSignature]
  );

  return { data, isLoading, isRefreshing, errors: errorMap, refresh };
};
