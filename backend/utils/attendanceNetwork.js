import { isIP } from "node:net";

const parseIPv4 = (value) => {
  if (typeof value !== "string") return null;
  const address = value.trim().startsWith("::ffff:")
    ? value.trim().slice("::ffff:".length)
    : value.trim();
  if (isIP(address) !== 4) return null;
  return address.split(".").reduce((result, octet) => ((result << 8) | Number(octet)) >>> 0, 0);
};

const parseIPv6 = (value) => {
  if (typeof value !== "string") return null;
  let address = value.trim();
  if (isIP(address) !== 6) return null;

  if (address.includes(".")) {
    const lastColon = address.lastIndexOf(":");
    const ipv4Value = parseIPv4(address.slice(lastColon + 1));
    if (ipv4Value === null) return null;
    address = `${address.slice(0, lastColon + 1)}${(ipv4Value >>> 16).toString(16)}:${(ipv4Value & 0xffff).toString(16)}`;
  }

  const compressionIndex = address.indexOf("::");
  const leftText = compressionIndex === -1 ? address : address.slice(0, compressionIndex);
  const rightText = compressionIndex === -1 ? "" : address.slice(compressionIndex + 2);
  const left = leftText ? leftText.split(":") : [];
  const right = rightText ? rightText.split(":") : [];
  const zeroGroups = 8 - left.length - right.length;
  if ((compressionIndex === -1 && zeroGroups !== 0) || (compressionIndex !== -1 && zeroGroups < 1)) {
    return null;
  }

  const groups = [
    ...left,
    ...Array(zeroGroups).fill("0"),
    ...right,
  ];
  const valueNumber = groups.reduce(
    (result, group) => (result << 16n) | BigInt(`0x${group}`),
    0n,
  );
  return valueNumber >> 32n === 0xffffn
    ? { family: 4, value: valueNumber & 0xffffffffn }
    : { family: 6, value: valueNumber };
};

const parseAddress = (value) => {
  const ipv4 = parseIPv4(value);
  if (ipv4 !== null) return { family: 4, value: BigInt(ipv4) };
  return parseIPv6(value);
};

const parseRange = (value) => {
  if (typeof value !== "string") return null;
  const [addressText, prefixText, ...extra] = value.trim().split("/");
  if (extra.length) return null;
  const sourceFamily = isIP(addressText.trim());
  const address = parseAddress(addressText);
  if (!address) return null;

  if (address.family === 4 && sourceFamily === 6 && prefixText !== undefined) {
    const mappedPrefix = Number(prefixText);
    if (!/^\d+$/.test(prefixText) || mappedPrefix < 112 || mappedPrefix > 128) {
      return null;
    }
    return { ...address, prefix: mappedPrefix - 96, bits: 32 };
  }

  const bits = address.family === 4 ? 32 : 128;
  if (prefixText === undefined) return { ...address, prefix: bits, bits };
  const prefix = Number(prefixText);
  const minimumPrefix = address.family === 4 ? 16 : 48;
  if (
    !/^\d+$/.test(prefixText)
    || prefix < minimumPrefix
    || prefix > bits
  ) {
    return null;
  }
  return { ...address, prefix, bits };
};

export const isValidOfficeNetworkRange = (value) => parseRange(value) !== null;

export const isOfficeNetworkAddress = (requestAddress, allowedRanges = []) => {
  const address = parseAddress(requestAddress);
  if (!address) return false;
  return allowedRanges.some((range) => {
    const network = parseRange(range);
    if (!network || network.family !== address.family) return false;
    const hostBits = BigInt(network.bits - network.prefix);
    const mask = ((1n << BigInt(network.prefix)) - 1n) << hostBits;
    return (address.value & mask) === (network.value & mask);
  });
};
