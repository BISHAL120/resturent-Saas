"use client"

/**
 * Connection status external store plus polling-fallback helpers.
 *
 * The store tracks one entry per live socket, not a single boolean, so React
 * strict-mode's mount/unmount/mount cycle and overlapping reconnect attempts
 * cannot leave a stale "connected" value behind. A scope is reported as
 * connected when at least one of its sockets is open.
 */
import * as React from "react"

import type { RealtimeScope } from "./client"

export type ConnectionStatus = "connecting" | "connected" | "disconnected"

type Listener = () => void

export class RealtimeStatusStore {
  private readonly statuses = new Map<symbol, ConnectionStatus>()
  private readonly listeners = new Set<Listener>()
  private snapshot = false

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = (): boolean => this.snapshot

  getServerSnapshot = (): boolean => false

  register(id: symbol): void {
    this.statuses.set(id, "connecting")
    this.recompute()
  }

  update(id: symbol, status: ConnectionStatus): void {
    if (!this.statuses.has(id)) return
    this.statuses.set(id, status)
    this.recompute()
  }

  unregister(id: symbol): void {
    this.statuses.delete(id)
    this.recompute()
  }

  private recompute(): void {
    let connected = false
    for (const status of this.statuses.values()) {
      if (status === "connected") {
        connected = true
        break
      }
    }
    if (connected === this.snapshot) return
    this.snapshot = connected
    for (const listener of this.listeners) listener()
  }
}

const stores = new Map<RealtimeScope, RealtimeStatusStore>()

export function realtimeStatusStore(
  scope: RealtimeScope = "staff",
): RealtimeStatusStore {
  let store = stores.get(scope)
  if (!store) {
    store = new RealtimeStatusStore()
    stores.set(scope, store)
  }
  return store
}

/** True while the socket for `scope` is healthy; polling is a fallback. */
export function useRealtimeConnected(scope: RealtimeScope = "staff"): boolean {
  const store = realtimeStatusStore(scope)
  return React.useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  )
}

/**
 * `refetchInterval` value: disabled while the socket is connected, otherwise
 * the caller's polling interval.
 */
export function pollingInterval(
  connected: boolean,
  ms: number,
): number | false {
  return connected ? false : ms
}

/** Hook form of {@link pollingInterval} for TanStack Query options. */
export function usePollingInterval(
  ms: number,
  scope: RealtimeScope = "staff",
): number | false {
  return pollingInterval(useRealtimeConnected(scope), ms)
}
