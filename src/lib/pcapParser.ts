/**
 * Browser-based PCAP/PCAPNG file parser.
 *
 * Reads raw packet capture files (libpcap and pcapng formats) directly in the
 * browser using ArrayBuffer. Extracts real packet metadata — source/destination
 * IPs, ports, protocol, timestamps, lengths — and groups packets into network
 * flows for batch prediction.
 *
 * Supports Ethernet → IPv4/IPv6 → TCP/UDP/ICMP.
 * No Node.js dependencies, no external services, no faked data.
 */

// ─── PCAP file format constants ──────────────────────────────────────────────

const PCAP_MAGIC_LE = 0xa1b2c3d4;
const PCAP_MAGIC_BE = 0xd4c3b2a1;
const PCAPNG_MAGIC = 0x0a0d0d0a;

const LINKTYPE_ETHERNET = 1;
const LINKTYPE_RAW = 101;
const LINKTYPE_LINUX_SLL = 113;

const ETHERTYPE_IPV4 = 0x0800;
const ETHERTYPE_IPV6 = 0x86dd;
const ETHERTYPE_ARP = 0x0806;

const IP_PROTO_ICMP = 1;
const IP_PROTO_TCP = 6;
const IP_PROTO_UDP = 17;
const IP_PROTO_ICMPV6 = 58;

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ParsedPacket {
  timestamp: number;
  source_ip: string;
  destination_ip: string;
  source_port: number;
  destination_port: number;
  protocol: string;
  packet_length: number;
}

export interface ExtractedFlow {
  timestamp: string;
  source_ip: string;
  destination_ip: string;
  source_port: number;
  destination_port: number;
  protocol: string;
  packet_length: number;
  flow_duration: number;
  num_packets: number;
  num_bytes: number;
  flow_packets_per_second: number;
  flow_bytes_per_second: number;
}

// ─── Byte reader helpers ────────────────────────────────────────────────────

class ByteReader {
  private view: DataView;
  private offset = 0;
  readonly littleEndian: boolean;
  readonly length: number;

  constructor(buffer: ArrayBuffer, littleEndian: boolean) {
    this.view = new DataView(buffer);
    this.littleEndian = littleEndian;
    this.length = buffer.byteLength;
  }

  get pos() {
    return this.offset;
  }
  seek(p: number) {
    this.offset = p;
  }
  skip(n: number) {
    this.offset += n;
  }
  remaining() {
    return this.length - this.offset;
  }

  u8() {
    return this.view.getUint8(this.offset++);
  }
  u16() {
    const v = this.view.getUint16(this.offset, this.littleEndian);
    this.offset += 2;
    return v;
  }
  u32() {
    const v = this.view.getUint32(this.offset, this.littleEndian);
    this.offset += 4;
    return v;
  }
  bytes(n: number): Uint8Array {
    const slice = new Uint8Array(this.view.buffer, this.offset, n);
    this.offset += n;
    return slice;
  }
}

// ─── PCAP (libpcap) parsing ──────────────────────────────────────────────────

function parsePcapGlobalHeader(reader: ByteReader): { linkType: number; snaplen: number; littleEndian: boolean } | null {
  if (reader.remaining() < 24) return null;
  const magic = reader.u32();
  let le: boolean;
  if (magic === PCAP_MAGIC_LE) le = true;
  else if (magic === PCAP_MAGIC_BE) le = false;
  else return null;

  // Re-create reader with correct endianness for the rest of the header
  const headerReader = new ByteReader(reader['view'].buffer, le);
  headerReader.seek(4);

  const versionMajor = headerReader.u16();
  const versionMinor = headerReader.u16();
  void versionMajor;
  void versionMinor;
  const thiszone = headerReader.u32();
  const sigfigs = headerReader.u32();
  const snaplen = headerReader.u32();
  const linkType = headerReader.u32();
  void thiszone;
  void sigfigs;

  return { linkType, snaplen, littleEndian: le };
}

function parsePcapPackets(reader: ByteReader, linkType: number): ParsedPacket[] {
  const packets: ParsedPacket[] = [];

  while (reader.remaining() >= 16) {
    const tsSec = reader.u32();
    const tsUsec = reader.u32();
    const inclLen = reader.u32();
    const origLen = reader.u32();
    void origLen;

    if (inclLen <= 0 || inclLen > reader.remaining()) break;

    const pktStart = reader.pos;
    const timestamp = tsSec + tsUsec / 1e6;

    const parsed = parsePacketPayload(reader, linkType, inclLen);
    if (parsed) {
      packets.push({ ...parsed, timestamp });
    }

    // Move to the end of this packet record
    reader.seek(pktStart + inclLen);
  }

  return packets;
}

// ─── PCAPNG parsing ──────────────────────────────────────────────────────────

function parsePcapng(reader: ByteReader): ParsedPacket[] {
  const packets: ParsedPacket[] = [];
  let linkType = LINKTYPE_ETHERNET; // default
  let interfaceTsResol = 6; // microseconds (10^-6), per pcapng spec default

  while (reader.remaining() >= 8) {
    const blockStart = reader.pos;
    let blockType = reader.u32();
    let blockTotalLength = reader.u32();

    // The section header's byte-order magic determines how every block in the
    // section is encoded. Detect it before trusting the first block length.
    if (blockType === PCAPNG_MAGIC && reader.remaining() >= 4) {
      const bom = new DataView(reader['view'].buffer).getUint32(blockStart + 8, true);
      const littleEndian = bom === 0x1a2b3c4d;
      reader = new ByteReader(reader['view'].buffer, littleEndian);
      reader.seek(blockStart);
      blockType = reader.u32();
      blockTotalLength = reader.u32();
    }

    if (blockTotalLength < 12 || blockTotalLength - 8 > reader.remaining()) {
      break;
    }

    const blockEnd = blockStart + blockTotalLength;

    switch (blockType) {
      case 0x0a0d0d0a: // Section Header Block
        reader.seek(blockEnd - 4);
        break;

      case 0x00000001: { // Interface Description Block
        // linkType at offset +8 (after blockType + blockLength)
        const lt = reader.u16();
        reader.u16(); // reserved
        reader.u32(); // snapLen
        // Options may contain if_tsresol (option code 9)
        // Scan options for if_tsresol
        while (reader.pos < blockEnd - 4) {
          if (reader.remaining() < 4) break;
          const optCode = reader.u16();
          const optLen = reader.u16();
          if (optCode === 0) break; // end of options
          if (optCode === 9 && optLen === 1) {
            // if_tsresol: value is a single byte
            const resol = reader.u8();
            if (resol < 128) interfaceTsResol = resol;
            reader.skip(optLen - 1);
          } else {
            reader.skip(optLen);
          }
          // Pad to 4-byte boundary
          const pad = (4 - (optLen % 4)) % 4;
          reader.skip(pad);
        }
        linkType = lt || LINKTYPE_ETHERNET;
        reader.seek(blockEnd - 4);
        break;
      }

      case 0x00000006: { // Enhanced Packet Block
        if (reader.remaining() < 20) {
          reader.seek(blockEnd - 4);
          break;
        }
        const interfaceID = reader.u32();
        void interfaceID;
        const tsHigh = reader.u32();
        const tsLow = reader.u32();
        const capturedLen = reader.u32();
        reader.u32(); // originalLen

        if (capturedLen > 0 && capturedLen <= reader.remaining()) {
          const pktStart = reader.pos;
          // Timestamp: (tsHigh << 32 | tsLow) / 10^interfaceTsResol
          const tsBigInt = tsHigh * 2 ** 32 + tsLow;
          const divisor = Math.pow(10, interfaceTsResol);
          const timestamp = tsBigInt / divisor;

          const parsed = parsePacketPayload(reader, linkType, capturedLen);
          if (parsed) {
            packets.push({ ...parsed, timestamp });
          }

          reader.seek(pktStart + capturedLen);
        }
        reader.seek(blockEnd - 4);
        break;
      }

      case 0x00000003: { // Simple Packet Block (legacy)
        if (reader.remaining() < 4) {
          reader.seek(blockEnd - 4);
          break;
        }
        const origLen = reader.u32();
        const capturedLen = Math.min(origLen, blockEnd - 4 - reader.pos);
        if (capturedLen > 0) {
          const pktStart = reader.pos;
          const parsed = parsePacketPayload(reader, linkType, capturedLen);
          if (parsed) {
            packets.push({ ...parsed, timestamp: 0 });
          }
          reader.seek(pktStart + capturedLen);
        }
        reader.seek(blockEnd - 4);
        break;
      }

      default:
        // Skip unknown blocks
        break;
    }

    // Ensure we're at block end (minus trailing block length)
    if (reader.pos !== blockEnd - 4) {
      reader.seek(blockEnd - 4);
    }
    // Read trailing block total length
    if (reader.remaining() >= 4) {
      reader.u32();
    }
  }

  return packets;
}

// ─── Packet payload parsing (Ethernet → IP → TCP/UDP/ICMP) ────────────────────

function parsePacketPayload(reader: ByteReader, linkType: number, capturedLen: number): Omit<ParsedPacket, 'timestamp'> | null {
  let offset = reader.pos;
  let remaining = capturedLen;

  // Handle link-layer headers
  if (linkType === LINKTYPE_ETHERNET) {
    if (remaining < 14) return null;
    // Skip 12 bytes of MAC addresses, read 2-byte ethertype (always big-endian / network byte order)
    reader.seek(offset + 12);
    const etype = reader['view'].getUint16(offset + 12, false);
    reader.seek(offset + 14);
    offset += 14;
    remaining -= 14;

    if (etype === ETHERTYPE_IPV4) {
      return parseIPv4(reader, offset, remaining);
    } else if (etype === ETHERTYPE_IPV6) {
      return parseIPv6(reader, offset, remaining);
    } else {
      return null; // ARP or other non-IP
    }
  } else if (linkType === LINKTYPE_RAW) {
    // Raw IP — no link-layer header
    return parseIPv4or6(reader, offset, remaining);
  } else if (linkType === LINKTYPE_LINUX_SLL) {
    if (remaining < 16) return null;
    // Linux SLL: 2 pkt type + 2 ARPHRD + 2 addr len + 8 addr + 2 protocol (big-endian)
    const etype = reader['view'].getUint16(offset + 14, false);
    reader.seek(offset + 16);
    offset += 16;
    remaining -= 16;
    if (etype === ETHERTYPE_IPV4) {
      return parseIPv4(reader, offset, remaining);
    } else if (etype === ETHERTYPE_IPV6) {
      return parseIPv6(reader, offset, remaining);
    }
    return null;
  }

  return null;
}

function parseIPv4or6(reader: ByteReader, offset: number, remaining: number): Omit<ParsedPacket, 'timestamp'> | null {
  if (remaining < 1) return null;
  const version = (reader.u8() >> 4) & 0xf;
  reader.seek(offset);
  if (version === 4) return parseIPv4(reader, offset, remaining);
  if (version === 6) return parseIPv6(reader, offset, remaining);
  return null;
}

function parseIPv4(reader: ByteReader, offset: number, remaining: number): Omit<ParsedPacket, 'timestamp'> | null {
  if (remaining < 20) return null;

  reader.seek(offset);
  const verIhl = reader.u8();
  const ihl = (verIhl & 0x0f) * 4;
  if (ihl < 20 || remaining < ihl) return null;

  reader.seek(offset + 9);
  const protocol = reader.u8();

  reader.seek(offset + 12);
  const srcIp = formatIPv4(reader.bytes(4));
  const dstIp = formatIPv4(reader.bytes(4));

  const totalLen = reader['view'].getUint16(offset + 2, false); // big-endian (network byte order)
  const packetLength = totalLen || remaining;

  const transportOffset = offset + ihl;
  const transportRemaining = remaining - ihl;

  return parseTransport(reader, protocol, transportOffset, transportRemaining, srcIp, dstIp, packetLength);
}

function parseIPv6(reader: ByteReader, offset: number, remaining: number): Omit<ParsedPacket, 'timestamp'> | null {
  if (remaining < 40) return null;

  reader.seek(offset + 6);
  const protocol = reader.u8(); // next header

  reader.seek(offset + 8);
  const srcIp = formatIPv6(reader.bytes(16));
  const dstIp = formatIPv6(reader.bytes(16));

  const payloadLen = reader['view'].getUint16(offset + 4, false); // big-endian (network byte order)
  const packetLength = (payloadLen || remaining - 40) + 40;

  const transportOffset = offset + 40;
  const transportRemaining = remaining - 40;

  return parseTransport(reader, protocol, transportOffset, transportRemaining, srcIp, dstIp, packetLength);
}

function parseTransport(
  reader: ByteReader,
  ipProtocol: number,
  offset: number,
  remaining: number,
  srcIp: string,
  dstIp: string,
  packetLength: number,
): Omit<ParsedPacket, 'timestamp'> | null {
  let protocol = 'OTHER';
  let srcPort = 0;
  let dstPort = 0;

  if (ipProtocol === IP_PROTO_TCP) {
    protocol = 'TCP';
    if (remaining >= 4) {
      srcPort = reader['view'].getUint16(offset, false); // big-endian (network byte order)
      dstPort = reader['view'].getUint16(offset + 2, false);
    }
  } else if (ipProtocol === IP_PROTO_UDP) {
    protocol = 'UDP';
    if (remaining >= 4) {
      srcPort = reader['view'].getUint16(offset, false); // big-endian (network byte order)
      dstPort = reader['view'].getUint16(offset + 2, false);
    }
  } else if (ipProtocol === IP_PROTO_ICMP) {
    protocol = 'ICMP';
  } else if (ipProtocol === IP_PROTO_ICMPV6) {
    protocol = 'ICMPv6';
  } else {
    protocol = `IP(${ipProtocol})`;
  }

  return {
    source_ip: srcIp,
    destination_ip: dstIp,
    source_port: srcPort,
    destination_port: dstPort,
    protocol,
    packet_length: packetLength,
  };
}

// ─── IP formatting ───────────────────────────────────────────────────────────

function formatIPv4(bytes: Uint8Array): string {
  return `${bytes[0]}.${bytes[1]}.${bytes[2]}.${bytes[3]}`;
}

function formatIPv6(bytes: Uint8Array): string {
  const groups: string[] = [];
  for (let i = 0; i < 16; i += 2) {
    groups.push(((bytes[i] << 8) | bytes[i + 1]).toString(16));
  }
  // Compress consecutive zero groups
  return groups.join(':').replace(/(^|:)(0(:|$))+/, '::').replace(/::+/, '::');
}

// ─── Flow grouping ───────────────────────────────────────────────────────────

interface FlowKey {
  key: string;
  srcIp: string;
  dstIp: string;
  srcPort: number;
  dstPort: number;
  protocol: string;
}

function flowKey(pkt: ParsedPacket): FlowKey {
  // Canonical 5-tuple (sorted so both directions map to same flow)
  const [a, b] =
    pkt.source_ip < pkt.destination_ip
      ? [pkt.source_ip, pkt.destination_ip, pkt.source_port, pkt.destination_port]
      : [pkt.destination_ip, pkt.source_ip, pkt.destination_port, pkt.source_port];

  return {
    key: `${a}|${b}|${pkt.protocol}`,
    srcIp: pkt.source_ip,
    dstIp: pkt.destination_ip,
    srcPort: pkt.source_port,
    dstPort: pkt.destination_port,
    protocol: pkt.protocol,
  };
}

function groupPacketsIntoFlows(packets: ParsedPacket[]): ExtractedFlow[] {
  const flowMap = new Map<string, {
    packets: ParsedPacket[];
    key: FlowKey;
  }>();

  for (const pkt of packets) {
    const fk = flowKey(pkt);
    let flow = flowMap.get(fk.key);
    if (!flow) {
      flow = { packets: [], key: fk };
      flowMap.set(fk.key, flow);
    }
    flow.packets.push(pkt);
  }

  const flows: ExtractedFlow[] = [];

  for (const [, flowData] of flowMap) {
    const pkts = flowData.packets;
    if (pkts.length === 0) continue;

    pkts.sort((a, b) => a.timestamp - b.timestamp);

    const firstTs = pkts[0].timestamp;
    const lastTs = pkts[pkts.length - 1].timestamp;
    const duration = Math.max(lastTs - firstTs, 0.001); // seconds, min 1ms
    const totalBytes = pkts.reduce((sum: number, p: ParsedPacket) => sum + p.packet_length, 0);
    const numPackets = pkts.length;
    const pps = numPackets / duration;
    const bps = totalBytes / duration;

    // Use the first packet's direction as the flow direction
    const first = pkts[0];

    flows.push({
      timestamp: new Date(firstTs * 1000).toISOString(),
      source_ip: first.source_ip,
      destination_ip: first.destination_ip,
      source_port: first.source_port,
      destination_port: first.destination_port,
      protocol: first.protocol,
      packet_length: Math.round(totalBytes / numPackets), // avg packet length
      flow_duration: Math.round(duration * 1000), // ms
      num_packets: numPackets,
      num_bytes: totalBytes,
      flow_packets_per_second: Math.round(pps * 100) / 100,
      flow_bytes_per_second: Math.round(bps * 100) / 100,
    });
  }

  return flows;
}

// ─── Public API ──────────────────────────────────────────────────────────────

export function isPcapFile(fileName: string): boolean {
  return /\.(pcap|pcapng|cap|dmp)$/i.test(fileName);
}

export function isCsvFile(fileName: string): boolean {
  return /\.csv$/i.test(fileName);
}

export async function parsePcapFile(file: File): Promise<ExtractedFlow[]> {
  const buffer = await file.arrayBuffer();

  // Detect format by magic bytes
  const magicView = new DataView(buffer);
  const magic = magicView.getUint32(0, false); // big-endian read

  let packets: ParsedPacket[] = [];

  if (magic === PCAPNG_MAGIC) {
    // pcapng
    const reader = new ByteReader(buffer, true);
    packets = parsePcapng(reader);
  } else {
    // libpcap
    const reader = new ByteReader(buffer, true);
    const header = parsePcapGlobalHeader(reader);
    if (!header) {
      throw new Error('Unrecognized file format. Expected PCAP or PCAPNG.');
    }
    // Use a reader with the correct endianness for parsing packets
    const pktReader = new ByteReader(buffer, header.littleEndian);
    pktReader.seek(24); // skip global header
    packets = parsePcapPackets(pktReader, header.linkType);
  }

  if (packets.length === 0) {
    throw new Error('No parseable packets found in the capture file.');
  }

  return groupPacketsIntoFlows(packets);
}
