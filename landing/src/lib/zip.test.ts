import { describe, expect, it } from "vitest";

import { crc32, makeZip } from "./zip";

const bytes = (text: string) => new TextEncoder().encode(text) as Uint8Array<ArrayBuffer>;

describe("crc32", () => {
  it("matches the standard check value", () => {
    expect(crc32(bytes("123456789"))).toBe(0xcbf43926);
    expect(crc32(bytes(""))).toBe(0);
  });
});

describe("makeZip", () => {
  it("writes valid local, central and end records", async () => {
    const blob = makeZip([
      { name: "a.txt", data: bytes("hello") },
      { name: "dir/b.txt", data: bytes("world!") },
    ]);
    const view = new DataView(await blob.arrayBuffer());

    // local header 30 + name + data: (30+5+5) + (30+9+6) = 85 -> central directory starts at 85
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint32(14, true)).toBe(crc32(bytes("hello")));

    const end = view.byteLength - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2);
    expect(view.getUint32(end + 12, true)).toBe(46 + 5 + 46 + 9);

    const centralOffset = view.getUint32(end + 16, true);
    expect(centralOffset).toBe(85);
    expect(view.getUint32(centralOffset, true)).toBe(0x02014b50);
    expect(blob.size).toBe(85 + (46 + 5) + (46 + 9) + 22);
  });
});
