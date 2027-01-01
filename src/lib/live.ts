import { LIVE_URL } from './api';
import type { Point, Position } from './types';

export type LiveMessage =
  | { type: 'snapshot' | 'positions'; positions: Position[] }
  | { type: 'offline'; vendorId: string }
  | { type: 'changed' | 'ready' | 'denied' | 'error' };

/** Satu koneksi WebSocket yang menyambung ulang sendiri. */
export class LiveConnection {
  private socket: WebSocket | null = null;
  private retry = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private closed = false;
  private selling: { token: string; last: Point | null } | null = null;
  private onMessage: (message: LiveMessage) => void;
  private onStatus: (connected: boolean) => void;

  constructor(onMessage: (message: LiveMessage) => void, onStatus: (connected: boolean) => void) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
    this.open();
  }

  private open() {
    const socket = new WebSocket(LIVE_URL);
    this.socket = socket;
    socket.onopen = () => {
      this.retry = 0;
      this.onStatus(true);
      if (!this.selling) return;
      this.send({ type: 'auth', token: this.selling.token });
      if (this.selling.last) this.send({ type: 'position', ...this.selling.last });
    };
    socket.onmessage = (event) => this.onMessage(JSON.parse(event.data));
    socket.onclose = () => {
      if (this.closed) return;
      this.onStatus(false);
      this.timer = setTimeout(() => this.open(), Math.min(15_000, 1000 * 2 ** this.retry++));
    };
  }

  private send(message: unknown) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
  }

  startSelling(token: string) {
    this.selling = { token, last: null };
    this.send({ type: 'auth', token });
  }

  sendPosition(point: Point) {
    if (!this.selling) return;
    this.selling.last = point;
    this.send({ type: 'position', ...point });
  }

  stopSelling() {
    if (this.selling) this.send({ type: 'stop' });
    this.selling = null;
  }

  close() {
    this.closed = true;
    clearTimeout(this.timer);
    this.socket?.close();
  }
}
