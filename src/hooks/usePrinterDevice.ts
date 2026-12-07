import { useCallback, useRef, useState } from 'react';
import type { ConnectedDeviceInfo, ConnectivitySettings } from '../types/receipt';

interface BluetoothRemoteGATTCharacteristicLike {
  writeValue: (data: BufferSource) => Promise<void>;
}

interface SerialPortLike {
  open: (opts: { baudRate: number }) => Promise<void>;
  writable: WritableStream<Uint8Array> | null;
  close: () => Promise<void>;
}

interface UsbDeviceLike {
  productName?: string;
  manufacturerName?: string;
  open: () => Promise<void>;
  selectConfiguration: (cfg: number) => Promise<void>;
  claimInterface: (iface: number) => Promise<void>;
  transferOut: (endpointNumber: number, data: BufferSource) => Promise<unknown>;
  close: () => Promise<void>;
}

export function usePrinterDevice() {
  const [connectedDevice, setConnectedDevice] = useState<ConnectedDeviceInfo | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [isConnecting, setIsConnecting] = useState(false);

  const bleCharRef = useRef<BluetoothRemoteGATTCharacteristicLike | null>(null);
  const serialPortRef = useRef<SerialPortLike | null>(null);
  const usbDeviceRef = useRef<UsbDeviceLike | null>(null);

  const connectBluetooth = useCallback(async (settings: ConnectivitySettings) => {
    setIsConnecting(true);
    setStatusMessage('');
    try {
      const nav = navigator as unknown as {
        bluetooth?: {
          requestDevice: (opts: unknown) => Promise<{
            name?: string;
            gatt?: {
              connect: () => Promise<{
                getPrimaryService: (uuid: string) => Promise<{
                  getCharacteristic: (uuid: string) => Promise<BluetoothRemoteGATTCharacteristicLike>;
                }>;
              }>;
            };
          }>;
        };
      };

      if (!nav.bluetooth) {
        setStatusMessage(
          'Web Bluetooth is unavailable in this browser. On Windows use Edge/Chrome; on iOS use Bluefy or AirPrint/System Print.',
        );
        return false;
      }

      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [settings.bluetoothServiceUuid],
      });

      const server = await device.gatt?.connect();
      if (server) {
        try {
          const service = await server.getPrimaryService(settings.bluetoothServiceUuid);
          bleCharRef.current = await service.getCharacteristic(settings.bluetoothCharUuid);
        } catch {
          bleCharRef.current = null;
        }
      }

      const name = device.name || 'BLE Thermal Printer';
      setConnectedDevice({
        interfaceType: 'bluetooth',
        name,
        detail: `GATT ${settings.bluetoothServiceUuid.slice(0, 8)}...`,
        connectedAt: new Date().toLocaleTimeString(),
      });
      setStatusMessage(`Connected to Bluetooth printer "${name}".`);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bluetooth pairing cancelled.';
      setStatusMessage(msg);
      return false;
    } finally {
      setIsConnecting(false);
    }
  }, []);

  const connectUsbOrSerial = useCallback(async (settings: ConnectivitySettings) => {
    setIsConnecting(true);
    setStatusMessage('');
    try {
      const nav = navigator as unknown as {
        serial?: { requestPort: () => Promise<SerialPortLike> };
        usb?: { requestDevice: (opts: { filters: unknown[] }) => Promise<UsbDeviceLike> };
      };

      if (nav.serial) {
        const port = await nav.serial.requestPort();
        await port.open({ baudRate: settings.usbBaudRate });
        serialPortRef.current = port;
        setConnectedDevice({
          interfaceType: 'usb',
          name: settings.printerName || 'USB Serial Thermal Printer',
          detail: `${settings.usbBaudRate} baud · ${settings.encoding}`,
          connectedAt: new Date().toLocaleTimeString(),
        });
        setStatusMessage(`Opened USB Serial port at ${settings.usbBaudRate} baud.`);
        return true;
      }

      if (nav.usb) {
        const dev = await nav.usb.requestDevice({ filters: [] });
        await dev.open();
        await dev.selectConfiguration(1);
        await dev.claimInterface(0);
        usbDeviceRef.current = dev;
        const name = dev.productName || 'WebUSB Thermal Printer';
        setConnectedDevice({
          interfaceType: 'usb',
          name,
          detail: `VID ${settings.usbVendorId} · PID ${settings.usbProductId}`,
          connectedAt: new Date().toLocaleTimeString(),
        });
        setStatusMessage(`Claimed USB printer "${name}".`);
        return true;
      }

      setStatusMessage(
        'Web Serial / WebUSB is available in Chromium browsers on Windows. Use System Print or AirPrint on iOS.',
      );
      return false;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'USB port selection cancelled.';
      setStatusMessage(msg);
      return false;
    } finally {
      setIsConnecting(false);
    }
  }, []);

  const verifyNetworkTarget = useCallback(async (settings: ConnectivitySettings) => {
    setIsConnecting(true);
    setStatusMessage('');
    const ip = settings.networkIp.trim();
    const port = settings.networkPort;

    if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) {
      setStatusMessage('Enter a valid IPv4 address before verifying.');
      setIsConnecting(false);
      return false;
    }

    // Browsers cannot open raw TCP sockets directly without a local print bridge,
    // so we register the configured network profile and prepare ESC/POS export / AirPrint fallback.
    setConnectedDevice({
      interfaceType: 'network',
      name: settings.printerName || `LAN Printer (${ip})`,
      detail: `${ip}:${port} · ${settings.networkProtocol.toUpperCase()}`,
      connectedAt: new Date().toLocaleTimeString(),
    });
    setStatusMessage(
      `Network endpoint ${ip}:${port} (${settings.networkProtocol.toUpperCase()}) saved and ready for ESC/POS or AirPrint dispatch.`,
    );
    setIsConnecting(false);
    return true;
  }, []);

  const disconnect = useCallback(async () => {
    try {
      await serialPortRef.current?.close();
    } catch {
      // ignore close errors
    }
    try {
      await usbDeviceRef.current?.close();
    } catch {
      // ignore close errors
    }
    bleCharRef.current = null;
    serialPortRef.current = null;
    usbDeviceRef.current = null;
    setConnectedDevice(null);
    setStatusMessage('Printer disconnected. System Print / AirPrint remains available.');
  }, []);

  const sendRawEscPos = useCallback(async (bytes: Uint8Array): Promise<{ ok: boolean; message: string }> => {
    try {
      if (bleCharRef.current) {
        const chunkSize = 180;
        for (let i = 0; i < bytes.length; i += chunkSize) {
          const slice = bytes.slice(i, i + chunkSize);
          await bleCharRef.current.writeValue(slice);
        }
        return { ok: true, message: `Sent ${bytes.length} bytes over Bluetooth GATT.` };
      }

      if (serialPortRef.current?.writable) {
        const writer = serialPortRef.current.writable.getWriter();
        await writer.write(bytes);
        writer.releaseLock();
        return { ok: true, message: `Sent ${bytes.length} bytes over USB Serial.` };
      }

      if (usbDeviceRef.current) {
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        await usbDeviceRef.current.transferOut(1, copy);
        return { ok: true, message: `Sent ${bytes.length} bytes over WebUSB.` };
      }

      return {
        ok: false,
        message: 'No direct hardware stream attached. Falling back to system print dialog.',
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Direct thermal transfer failed.',
      };
    }
  }, []);

  return {
    connectedDevice,
    statusMessage,
    isConnecting,
    connectBluetooth,
    connectUsbOrSerial,
    verifyNetworkTarget,
    disconnect,
    sendRawEscPos,
    setStatusMessage,
  };
}
